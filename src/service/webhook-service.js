import axios from "axios";
import fs from "fs";
import path from "path";
import { validate } from "../validation/validation.js";
import { receiveWebhookValidation, createWebhookSettingValidation, listWebhookSettingValidation } from "../validation/webhook-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData, findWebhookSettingCorporate, sendTelegramMessage, findCorporateData } from "../middleware/custom-function-middleware.js";
import { createSignatureString, releaseSignatureString } from "../middleware/secure-secret-middleware.js";
import { addWebhookJob } from '../queue/queue-client-mq.js';

const receiveWebhook = async (request) => {
    const validatedData = validate(receiveWebhookValidation, request);

    try {
        // Fix: Use prismaClient instead of prisma
        let deviceData;
        if (validatedData.device) {
            deviceData = {
                device_id: "1",
                corporate_id: validatedData.cloud_id
            };
        } else {
            const filterDevice = [];
            filterDevice.push({
                code: validatedData.cloud_id
            });

            if (validatedData.data.pin) {
                const employeeData = await prismaClient.employees.findFirst({
                    where: {
                        AND: [
                            { id_number: validatedData.data.pin },
                            {
                                users: {
                                    some: {
                                        status: "ACTIVE"
                                    }
                                }
                            }
                        ]
                    },
                    select: {
                        employee_id: true,
                        users: {
                            select: {
                                corporate_id: true
                            }
                        }
                    }
                });

                if (employeeData) {
                    validatedData.corporate_id = employeeData.users[0].corporate_id;
                    if (validatedData.corporate_id) {
                        filterDevice.push({
                            corporate_id: validatedData.corporate_id
                        });
                    }
                }
            }

            deviceData = await prismaClient.devices.findFirst({
                where: {
                    AND: filterDevice
                }
            });

            if (!deviceData) {
                await sendTelegramMessage("WEBHOOK DEVICE", `Device ID not found for data:\n\n\`\`\`json\n${JSON.stringify(request, null, 2)}\n\`\`\``);
                throw new Error(`Device ID not found`);
            }
        }

        // Handle webhook forwarding using Redis Queue
        const webhookSettingData = await findWebhookSettingCorporate(deviceData.corporate_id, validatedData.type.toUpperCase());
        if (webhookSettingData.success) {
            // Add job to Redis queue
            const queueResult = await addWebhookJob({
                destination_url: webhookSettingData.data.destination_url,
                request: request,
                corporate_id: deviceData.corporate_id,
                device_id: deviceData.device_id,
                webhook_type: validatedData.type.toUpperCase()
            });

            if (!queueResult.success) {
                // If queue fails, fallback to direct forwarding
                await sendTelegramMessage(
                    "QUEUE FALLBACK", 
                    `Failed to add job to queue, using direct forwarding:\n\n` +
                    `**Queue Error:** ${queueResult.error}\n` +
                    `**Destination:** ${webhookSettingData.data.destination_url}\n` +
                    `**Time:** ${new Date().toISOString()}`
                );
                
                setImmediate(async () => {
                    const destination_url = webhookSettingData.data.destination_url;
                    try {
                        const forwardResponse = await axios.post(destination_url, request, {
                            headers: { "Content-Type": "application/json" },
                            timeout: 10000
                        });

                        if (forwardResponse.status < 200 || forwardResponse.status >= 300) {
                            await sendTelegramMessage("WEBHOOK FALLBACK ERROR", `Failed to forward webhook (fallback) to ${destination_url} with status ${forwardResponse.status}:\n\n\`\`\`json\n${JSON.stringify(request, null, 2)}\n\`\`\``);
                        }
                    } catch (error) {
                        await sendTelegramMessage("WEBHOOK FALLBACK ERROR", `Failed to forward webhook (fallback) to ${destination_url}:\n\n\`\`\`json\n${JSON.stringify(error.message, null, 2)}\n\`\`\``);
                    }
                });
            }
        }

        // Handle file operations with proper error handling
        const webhook_log_id = getId();
        const log_file_name = `${webhook_log_id}.txt`;
        const dirPath = path.join("assets/webhook-log-file/");
        const filePath = path.join(dirPath, log_file_name);

        try {
            await fs.promises.mkdir(dirPath, { recursive: true });
            await fs.promises.writeFile(filePath, JSON.stringify(request, null, 2), "utf-8");
        } catch (fileError) {
            await sendTelegramMessage("WEBHOOK DEVICE", `Failed to write webhook log file: ${fileError.message}`);
            throw new Error(`Failed to write webhook log file`);
        }

        const pathLogFile = `/webhook-log-file/${log_file_name}`;

        // Database transaction for webhook log creation
        const processReceiveWebhook = await prismaClient.$transaction(
            async (prisma) => {
                const createWebhookData = await prisma.webhook_device_log.create({
                    data: {
                        webhook_log_id: webhook_log_id,
                        type: validatedData.type.toUpperCase(),
                        log_file: pathLogFile,
                        device_id: deviceData.device_id,
                        corporate_id: deviceData.corporate_id
                    }
                });

                if (!createWebhookData) {
                    throw new Error(`Fail create webhook`);
                }

                return createWebhookData;
            },
            {
                timeout: 10000 // Increased timeout for database transaction
            }
        );

        return ResponseSuccessDetail(processReceiveWebhook, getId());
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", "bot", "receiveWebhook", er.message);
        return createErrorLog;
    }
};

const createWebhookSetting = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(createWebhookSettingValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, `Fail get user data`);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") {
            throw new ResponseError(402, "Only Management can do this");
        }
    }

    validatedData.type = "ATTLOG"; // AKU SET MANUAL UNTUK SAAT INI

    const filters = [];

    filters.push({
        corporate_id: validatedData.corporate_id
    });

    filters.push({
        type: validatedData.type
    });

    try {
        const processCreateWebhookSetting = await prismaClient.$transaction(async (prisma) => {
            const countWebhookData = await prisma.webhook_setting.count({
                where: {
                    AND: filters
                }
            });

            if (countWebhookData !== 0) throw new Error(`Already Exist`);

            const createWebhook = await prisma.webhook_setting.create({
                data: {
                    webhook_id: getId(),
                    destination_url: validatedData.destination_url,
                    corporate_id: validatedData.corporate_id,
                    created_by: userId,
                    updated_by: userId
                }
            });

            if (!createWebhook) throw new Error(`Fail create webhook`);

            return createWebhook;
        });

        if (processCreateWebhookSetting) {
            return ResponseSuccessDetail(processCreateWebhookSetting, getId());
        } else {
            throw new Error("Fail create webhook");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "createWebhookSetting", er.message);
        return createErrorLog;
    }
};

const listWebhookSetting = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listWebhookSettingValidation, newRequest);

    if (userType === "CLIENT") {
        const getUserData = await findUserData(userId);

        if (!getUserData.success) {
            throw new ResponseError(404, getUserData.message);
        }

        validatedData.corporate_id = getUserData.data.corporate_id;

        if (getUserData.data.employees.department_id !== "1") throw new ResponseError(405, "Only Management can do this");
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];

    if (validatedData.corporate_id) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    if (validatedData.q !== null) {
        filters.push({
            name: { contains: validatedData.q }
        });
    }

    const countData = await prismaClient.webhook_setting.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) {
        throw new ResponseError(404, "Tidak ditemukan");
    }

    try {
        const listData = await prismaClient.webhook_setting.findMany({
            where: {
                AND: filters
            },
            take: validatedData.limit,
            skip: skip,
            include: {
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                }
            }
        });

        if (!listData) {
            throw new Error("Belum ada webhook terdaftar");
        }

        const requestId = getId();
        const paging = {
            page: validatedData.page,
            total_data: countData,
            total_page: Math.ceil(countData / validatedData.limit)
        };

        return ResponseSuccessList(listData, paging, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listWebhookSetting", er.message);
        return createErrorLog;
    }
};

export default {
    receiveWebhook,
    createWebhookSetting,
    listWebhookSetting
};
