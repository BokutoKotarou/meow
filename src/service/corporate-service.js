import { validate } from "../validation/validation.js";
import { listCorporateValidation, detailCorporateValidation, updateCorporateValidation } from "../validation/corporate-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData, toDecimal, generateKey } from "../middleware/custom-function-middleware.js";

const listCorporate = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listCorporateValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        if (userData.data.employees.department_id !== "1") throw new ResponseError(404, `Only HR`);

        validatedData.corporate_id = userData.data.corporate_id;
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];

    if (validatedData.q !== null) {
        filters.push({
            OR: [{ name: { contains: validatedData.q } }, { code: { contains: validatedData.q } }]
        });
    }

    if (validatedData.corporate_id || validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    const countData = await prismaClient.corporates.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) {
        throw new ResponseError(404, "Tidak ditemukan");
    }

    try {
        const listData = await prismaClient.corporates.findMany({
            where: {
                AND: filters
            },
            take: validatedData.limit,
            skip: skip
        });

        if (!listData) {
            throw new Error("Belum ada corporate terdaftar");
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
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listCorporate", er.message);
        return createErrorLog;
    }
};

const detailCorporate = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(listCorporateValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(404, userData.message);
        validatedData.corporate_id = userData.data.corporate_id;
    }

    const corporateData = await prismaClient.corporates.findFirst({
        where: {
            corporate_id: validatedData.corporate_id
        }
    });

    if (!corporateData) {
        throw new ResponseError(404, "Corporate not found");
    }

    const requestId = getId();
    return ResponseSuccessDetail(corporateData, requestId);
};

const updateCorporate = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(updateCorporateValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        if (userData.data.employees.department_id !== "1") throw new ResponseError(404, `Only HR`);

        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const corporateData = await prismaClient.corporates.findFirst({
        where: {
            corporate_id: validatedData.corporate_id
        }
    });

    if (!corporateData) {
        throw new ResponseError(404, "Corporate not found");
    }

    const updateDataPost = {
        name: validatedData.name,
        code: validatedData.code
    };

    let fillAllSetting = 0;

    if (validatedData.check_in_start && validatedData.check_in_start !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.check_in_start = validatedData.check_in_start;
    }

    if (validatedData.check_in_limit && validatedData.check_in_limit !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.check_in_limit = validatedData.check_in_limit;
    }

    if (validatedData.check_out_start && validatedData.check_out_start !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.check_out_start = validatedData.check_out_start;
    }

    if (validatedData.check_out_limit && validatedData.check_out_limit !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.check_out_limit = validatedData.check_out_limit;
    }

    if (validatedData.presence_method && validatedData.presence_method !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.presence_method = validatedData.presence_method;
    }

    if (validatedData.latitude && validatedData.latitude !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.latitude = validatedData.latitude;
        // updateDataPost.latitude = toDecimal(validatedData.latitude);
    }

    if (validatedData.longitude && validatedData.longitude !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.longitude = validatedData.longitude;
        // updateDataPost.longitude = toDecimal(validatedData.longitude);
    }

    if (validatedData.radius_tolerance && validatedData.radius_tolerance !== null) {
        fillAllSetting = fillAllSetting + 1;
        updateDataPost.radius_tolerance = validatedData.radius_tolerance;
    }

    if (validatedData.max_permission_req_per_year && validatedData.max_permission_req_per_year !== null) {
        updateDataPost.max_permission_req_per_year = validatedData.max_permission_req_per_year;
    }
    // console.log(updateDataPost);

    if (fillAllSetting === 4) {
        updateDataPost.is_time_set = "YES";
    }

    try {
        const updateData = await prismaClient.corporates.update({
            where: {
                corporate_id: validatedData.corporate_id
            },
            data: updateDataPost
        });

        if (!updateData) {
            throw new Error("Update corporate failed");
        }

        const requestId = getId();
        return ResponseSuccessDetail(updateData, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "updateCorporate", er.message);
        return createErrorLog;
    }
};

export default {
    listCorporate,
    updateCorporate,
    detailCorporate
};
