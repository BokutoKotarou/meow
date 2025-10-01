import { parseISO, addHours, formatISO, fromUnixTime } from "date-fns";
import { validate } from "../validation/validation.js";
import {
    registerBankValidation,
    updateBankValidation,
    listBankValidation
} from "../validation/bank-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, generateKey, findUserData, validateDynamicRequiredFields } from "../middleware/custom-function-middleware.js";
import { tr } from "date-fns/locale";

const registerBank = async (userAuth, request) => {
    let userId    = userAuth.userId;
    let userType  = userAuth.userType;

    const validatedData = validate(registerBankValidation, request);
    const { code, name } = validatedData;
    
    if (userType === "CLIENT") {
        throw new ResponseError(403, "You are not authorized to access this resource");
    }

    const filter = [];

    if (code) {
        filter.push({
            code: code
        })
    }
    if (name) {
        filter.push({
            name: name
        })
    }
    const checkBank = await prismaClient.banks.findFirst({
        where: {
            AND: filter
        }
    });
    if (checkBank) throw new ResponseError(409, "Bank already exist");

    const createData = {
        bank_id: getId(),
        code: validatedData.code,
        name: validatedData.name,
        created_by: userId,
        updated_by: userId,
    }

    try {
        const prosessCreateBank = await prismaClient.$transaction(async (prisma) => {
            const createBank = await prisma.banks.create({
                data: createData,
            });

            if (!createBank) throw new ResponseError(500, "Failed to create bank");
            return createBank;
        })
        if (!prosessCreateBank) throw new ResponseError(500, "Failed to create bank");

        const requestId = getId();
        return ResponseSuccessDetail(prosessCreateBank, requestId, "Success create bank");
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "update-bank",
            error.message,
        )
        return createErrorLog;
    }
}

const updateBank = async (userAuth, request) => {
    let userId    = userAuth.userId;
    let userType  = userAuth.userType;

    const validatedData = validate(updateBankValidation, request);
    const { bank_id } = validatedData;

    if (userType === "CLIENT") {
        throw new ResponseError(403, "You are not authorized to access this resource");
    }

    const checkBank = await prismaClient.banks.findFirst({
        where: {
            bank_id: bank_id
        }
    });

    if (!checkBank) throw new ResponseError(404, "Bank not found");

    const updateData = {
        code: validatedData.code,
        name: validatedData.name,
        updated_by: userId,
    }

    try {
        const prosessUpdateBank = await prismaClient.$transaction(async (prisma) => {
            const updateBank = await prisma.banks.update({
                where: {
                    bank_id: bank_id
                },
                data: updateData,
            });
            if (!updateBank) throw new ResponseError(500, "Failed to update bank");
            return updateBank;
        })

        if (!prosessUpdateBank) throw new ResponseError(500, "Failed to update bank");
        const requestId = getId();
        return ResponseSuccessDetail(prosessUpdateBank, requestId, "Success update bank");
    } catch (error) {
        const requestId = getId();
        const createErrorLog = await createLog(
            requestId,
            validatedData,
            "ERROR",
            userId,
            "update-bank",
            error.message,
        )
        return createErrorLog;
    }
}

const listBank = async (userAuth, request) => {
    let userId    = userAuth.userId;
    let userType  = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };
    const validatedData = validate(listBankValidation, newRequest);

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filter = [];

    if (validatedData.q) {
        filter.push({
            OR: [
                {
                    code: {
                        contains: validatedData.q
                    }
                },
                {
                    name: {
                        contains: validatedData.q
                    }
                }
            ]
        })
    }

    const countData = await prismaClient.banks.count({
        where: {
            AND: filter
        }
    });

    if (countData === 0) throw new ResponseError(404, "Bank not found"); //check i

    const totalPage = Math.ceil(countData / validatedData.limit);
    const currentPage = validatedData.page;
    try {
        const prosessListBank = await prismaClient.$transaction(async (prisma) => {
            const listBank = await prisma.banks.findMany({
                where: {
                    AND: filter
                },
                skip: skip,
                take: validatedData.limit,
                orderBy: {
                    created_at: 'desc'
                }
            });
            if (!listBank) throw new ResponseError(500, "Failed to list bank");
            return listBank;
        })
        if (!prosessListBank) throw new ResponseError(500, "Failed to list bank");
        const requestId = getId();
        const paging = {
            page : validatedData.page,
            total_data : countData,
            total_page : Math.ceil(countData / validatedData.limit),
        }
        return ResponseSuccessList(prosessListBank, paging, requestId);
    } catch (error) {
        const requestId = getId();
        return ResponseError(500, error.message, requestId);
    }
}

export default {
    registerBank,
    updateBank,
    listBank
}