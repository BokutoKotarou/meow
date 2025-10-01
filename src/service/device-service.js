import { validate } from "../validation/validation.js";
import { registerDeviceValidation, listDeviceValidation } from "../validation/device-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData, generateKey } from "../middleware/custom-function-middleware.js";
import { createSignatureString, releaseSignatureString } from "../middleware/secure-secret-middleware.js";

const registerDevice = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(registerDeviceValidation, request);

    if (userType === "CLIENT") throw new ResponseError(403, `Not allowed`);

    const filters = [];

    filters.push({
        corporate_id: validatedData.corporate_id
    });

    filters.push({
        sn: validatedData.sn
    });

    filters.push({
        code: validatedData.code
    });

    const checkDevice = await prismaClient.devices.count({
        where: {
            AND: filters
        }
    });

    if (checkDevice !== 0) {
        throw new ResponseError(409, "Device sudah terdaftar");
    }

    const auth_code_encrypt = createSignatureString(validatedData.auth_code, process.env.SIGNATURE_TOKEN_SECRET);

    // const decrypted_user_data = releaseSignatureString(encrypted_user_data, process.env.SIGNATURE_TOKEN_SECRET);

    const createDeviceData = {
        device_id: getId(),
        sn: validatedData.sn,
        code: validatedData.code,
        corporate_id: validatedData.corporate_id,
        auth_code: auth_code_encrypt,
        created_by: userId,
        updated_by: userId
    };

    try {
        const processCreateDevice = await prismaClient.$transaction(async (prisma) => {
            const createDeviceGo = await prisma.devices.create({
                data: createDeviceData,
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

            if (!createDeviceGo) {
                throw new Error("Gagal mendaftarkan device");
            }

            return createDeviceGo;
        });

        if (processCreateDevice) {
            const newResponse = {
                device_id: processCreateDevice.device_id,
                sn: processCreateDevice.sn,
                code: processCreateDevice.code,
                status: processCreateDevice.status,
                corporates: processCreateDevice.corporates
            };

            const requestId = getId();
            return ResponseSuccessDetail(newResponse, requestId);
        } else {
            throw new Error("Gagal mendaftarkan device");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "registerDevice", er.message);
        return createErrorLog;
    }
};

const listDevice = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listDeviceValidation, newRequest);

    if (userType === "CLIENT") {
        const getUserData = await findUserData(userId);

        if (!getUserData.success) {
            throw new ResponseError(404, getUserData.message);
        }

        validatedData.corporate_id = getUserData.data.corporate_id;

        if (getUserData.data.employees.department_id !== "1") {
            throw new ResponseError(404, "Only Managament can do this");
        }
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

    const countData = await prismaClient.devices.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) {
        throw new ResponseError(404, "Tidak ditemukan");
    }

    try {
        const listData = await prismaClient.devices.findMany({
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
            throw new Error("Belum ada device terdaftar");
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
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listDevice", er.message);
        return createErrorLog;
    }
};

export default {
    registerDevice,
    listDevice
};
