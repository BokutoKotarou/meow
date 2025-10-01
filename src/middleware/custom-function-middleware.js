import { PrismaClient } from "@prisma/client";
import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import axios from "axios";
// import { broadcastDataToCheckBill, broadcastDataToOrderStatus } from '../service/websocket-service.js';

// start prisma orm function
const prisma = new PrismaClient();

const deleteSpecificMany = async (tableName, filterConditions) => {
    try {
        // Check if the tableName is valid
        if (!prisma[tableName]) {
            throw new Error(`Table name "${tableName}" is not valid.`);
        }

        // cek data ada gak kalau tidak ada return true
        const cekData = await prisma[tableName].count({
            where: {
                AND: filterConditions
            }
        });

        if (cekData === 0) {
            return true;
        }
        // Perform the deleteMany operation
        const deletedRecords = await prisma[tableName].deleteMany({
            where: {
                AND: filterConditions
            }
        });

        if (!deletedRecords) {
            return false;
        }

        return true;
    } catch (error) {
        throw error;
    }
};

const updateSpecificMany = async (tableName, filterConditions, dataToUpdate, messagedebug) => {
    try {
        // Lakukan validasi filterConditions dan dataToUpdate jika diperlukan

        let pesandebuging;
        if (messagedebug) {
            pesandebuging = messagedebug;
        }
        // Periksa apakah ada data yang cocok dengan kondisi filter
        const existingRecords = await prisma[tableName].findMany({
            where: filterConditions
        });

        if (existingRecords.length === 0) {
            return {
                success: false,
                message: `No records found in ${tableName} with the provided filter conditions ${pesandebuging}`
            };
        }

        const updatedRecords = await prisma[tableName].updateMany({
            where: filterConditions,
            data: dataToUpdate
        });

        return {
            success: true,
            message: `Updated ${updatedRecords.count} records in ${tableName}`
        };
    } catch (error) {
        return {
            success: false,
            message: `Failed to update records in ${tableName}: ${error.message}`
        };
    }
};

const createLog = async (requestId, requestParamx, statusRequest, userId, service, message) => {
    try {
        let createLogData = {
            log_id: requestId,
            params: JSON.stringify(requestParamx),
            status: statusRequest,
            service: service,
            message: message
        };

        if (userId) {
            createLogData.created_by = userId;
        }

        const createdLog = await prisma.logs.create({
            data: createLogData
        });

        if (statusRequest === "ERROR") {
            const newResponseError = {
                code: 500,
                request_id: requestId,
                errors: message
            };

            return newResponseError;
        } else {
            return createdLog;
        }
        // return {"data":"ok"}
    } catch (error) {
        // Di sini, kamu dapat menangani kesalahan saat mencoba membuat log
        throw error;
    }
};

const findUserData = async (userId) => {
    try {
        const userData = await prisma.users.findFirst({
            where: {
                user_id: userId
            },
            include: {
                employees: true,
                corporates: true
            }
        });

        if (!userData) {
            return {
                success: false,
                message: `Data user tidak ditemukan`
            };
        }

        return {
            success: true,
            data: userData
        };
    } catch (error) {
        return {
            success: false,
            message: `Gagal get data user: ${error.message}`
        };
    }
};

const findCorporateData = async (corporateId) => {
    try {
        const corporateData = await prisma.corporates.findFirst({
            where: {
                corporate_id: corporateId
            }
        });

        if (!corporateData) {
            return {
                success: false,
                message: `Data korporasi tidak ditemukan`
            };
        }

        return {
            success: true,
            data: corporateData
        };
    } catch (error) {
        return {
            success: false,
            message: `Gagal get data korporasi: ${error.message}`
        };
    }
};

const findUserListCorporate = async (corporateId, departmentId) => {
    try {
        const userList = await prisma.users.findMany({
            where: {
                AND: [{ corporate_id: corporateId }, { employees: { department_id: departmentId } }]
            },
            select: {
                user_id: true,
                corporate_id: true,
                employee_id: true
            }
        });

        if (!userList) {
            return {
                success: false,
                message: `List user not found`
            };
        }

        return {
            success: true,
            data: userList
        };
    } catch (error) {
        return {
            success: false,
            message: `Gagal get data list user: ${error.message}`
        };
    }
};

const getId = () => {
    const uuid = uuidv4();
    const md5Hash = crypto.createHash("md5").update(uuid).digest("hex");
    return md5Hash;
};

const toDecimal = (value) => {
    // Cek apakah ada koma, jika ada ubah ke titik, lalu konversi ke float
    return value.includes(",") ? parseFloat(value.replace(",", ".")) : parseFloat(value);
};

const generateKey = (ini) => {
    return crypto.createHash("sha256").update(ini).digest("hex").slice(0, 32);
};

const getTomorrowDay = (x) => {
    const today = new Date();
    const tomorrow = new Date(today.getTime() + x * 24 * 60 * 60 * 1000); // Tambahkan x hari ke tanggal sekarang

    const year = tomorrow.getFullYear();
    const month = String(tomorrow.getMonth() + 1).padStart(2, "0");
    const day = String(tomorrow.getDate()).padStart(2, "0");
    const hours = String(tomorrow.getHours()).padStart(2, "0");
    const minutes = String(tomorrow.getMinutes()).padStart(2, "0");
    const seconds = String(tomorrow.getSeconds()).padStart(2, "0");

    const isoFormattedDate = `${year}-${month}-${day}T${hours}:${minutes}:${seconds}Z`;

    return isoFormattedDate;
};

const replaceBigInt = (obj) => {
    if (Array.isArray(obj)) {
        return obj.map(replaceBigInt);
    } else if (obj !== null && typeof obj === "object") {
        return Object.fromEntries(Object.entries(obj).map(([key, value]) => [key, replaceBigInt(value)]));
    } else if (typeof obj === "bigint") {
        return obj.toString();
    } else {
        return obj;
    }
};

function generateIdByTime() {
    const now = new Date();

    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0"); // Tambahkan 1 karena bulan dimulai dari 0
    const day = String(now.getDate()).padStart(2, "0");
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    const seconds = String(now.getSeconds()).padStart(2, "0");
    const milliseconds = String(now.getMilliseconds()).padStart(3, "0"); // Milidetik selalu 3 digit

    return `${year}${month}${day}${hours}${minutes}${seconds}${milliseconds}`;
}

const validateDynamicRequiredFields = (data, key, params, coditionarray) => {
    if (data[key] === params) {
        // const clientRequiredFields = ["full_name", "nick_name", "status", "id_type", "corporate_id", "department_id", "role_id", "hire_date", "id_card_number"];
        const clientRequiredFields = coditionarray;
        for (const field of clientRequiredFields) {
            if (data[field] === undefined || data[field] === null) {
                throw new Error(`Validation error: ${field} is required for ${params} type`);
            }
        }
    }
};

const sendTelegramMessage = async (title, message) => {
    try {
        const chatId = process.env.TELE_CHAT_ID;
        const token = process.env.TELE_TOKEN;

        if (!chatId || !token) {
            throw new Error("TELE_CHAT_ID atau TELE_TOKEN tidak ditemukan dalam environment variables");
        }

        const url = `https://api.telegram.org/bot${token}/sendMessage`;

        let newMessage = `*== INFO ${title}*\n\n`;
        newMessage += message;

        const response = await axios.post(url, {
            chat_id: chatId,
            text: newMessage,
            parse_mode: "Markdown"
        });

        return response.data;
    } catch (error) {
        console.error("Gagal mengirim pesan Telegram:", error.message);
        return null;
    }
};

const findWebhookSettingCorporate = async (corporateId, typeFind) => {
    try {
        const webhookData = await prisma.webhook_setting.findFirst({
            where: {
                corporate_id: corporateId,
                type: typeFind,
                status: "ACTIVE"
            }
        });

        if (!webhookData) {
            return {
                success: false,
                message: `Webhook Data Not found`
            };
        }

        return {
            success: true,
            data: webhookData
        };
    } catch (error) {
        return {
            success: false,
            message: `Fail fetch webhook data: ${error.message}`
        };
    }
};

function generateUniqueCodeYMDT() {
    const now             = new Date();
    const year            = String(now.getFullYear()).slice(-2);
    const month           = String(now.getMonth() + 1).padStart(2, "0");
    const day             = String(now.getDate()).padStart(2, "0");
    const hours           = String(now.getHours()).padStart(2, "0");
    const minutes         = String(now.getMinutes()).padStart(2, "0");
    const seconds         = String(now.getSeconds()).padStart(2, "0");
    const milliseconds    = String(now.getMilliseconds()).padStart(3, "0");
    return `${year}${month}${day}${hours}${minutes}${seconds}${milliseconds}`;
}

export { deleteSpecificMany, updateSpecificMany, getId, getTomorrowDay, generateKey, replaceBigInt, generateIdByTime, createLog, findUserData, findCorporateData, findUserListCorporate, validateDynamicRequiredFields, sendTelegramMessage, findWebhookSettingCorporate, toDecimal, generateUniqueCodeYMDT };