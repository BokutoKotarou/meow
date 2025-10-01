import { parseISO, differenceInDays, differenceInHours, isBefore, addHours, formatISO } from "date-fns";
import { validate } from "../validation/validation.js";
import {
    registerPermissionTypeValidation,
    listPermissionTypeValidation,
    updatePermissionTypeValidation,
    detailPermissionTypeValidation,
    createPermissionRequestValidation,
    listPermissionRequestValidation,
    detailPermissionRequestValidation,
    actionpermissionRequestValidation,
    registerPermissionDeductionTypeValidation,
    updatePermissionDeductionTypeValidation,
    listPermissionDeductionTypeValidation
} from "../validation/permission-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData, findUserListCorporate } from "../middleware/custom-function-middleware.js";
import { console } from "inspector";

const registerPermissionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(registerPermissionTypeValidation, request);
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(504, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") throw new ResponseError(403, `HR only`);
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const filters = [];

    filters.push({
        corporate_id: validatedData.corporate_id
    });

    filters.push({
        name: validatedData.name
    });

    const checkData = await prismaClient.leave_types.count({
        where: {
            AND: filters
        }
    });

    if (checkData !== 0) {
        throw new ResponseError(409, "Tipe perijinan sudah terdaftar");
    }

    const createData = {
        leave_type_id: getId(),
        name: validatedData.name,
        corporate_id: validatedData.corporate_id,
        require_approval: validatedData.require_approval,
        duration_type: validatedData.duration_type,
        max_duration: validatedData.max_duration,
        require_proof: validatedData.require_proof,
        deduct_from_annual_leave: validatedData.deduct_from_annual_leave,
        max_request_per_year: validatedData.max_request_per_year,
        min_submission_days: validatedData.min_submission_days,
        same_day_submission: validatedData.same_day_submission,
        approval_level: validatedData.approval_level,
        leave_deduction_status: validatedData.leave_deduction_status,
        created_by: userId,
        updated_by: userId
    };

    try {
        const processCreateLeaveType = await prismaClient.$transaction(async (prisma) => {
            const insertLeaveType = await prisma.leave_types.create({
                data: createData,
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

            if (!insertLeaveType) {
                throw new Error("Fail create permission type");
            }

            const insertPermissionTypeDetails = await prisma.leave_type_details.createMany({
                data: validatedData.leave_deduction_type_ids.map((detail) => ({
                    leave_type_detail_id: getId(),
                    leave_type_id: insertLeaveType.leave_type_id,
                    leave_deduction_type_id: detail
                }))
            });

            if (!insertPermissionTypeDetails) {
                throw new Error("Fail create permission type details");
            }

            return insertLeaveType;
        });

        if (processCreateLeaveType) {
            const requestId = getId();
            return ResponseSuccessDetail(processCreateLeaveType, requestId);
        } else {
            throw new Error("Fail create permission type");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "registerPermissionType", er.message);
        return createErrorLog;
    }
};

const listPermissionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listPermissionTypeValidation, newRequest);

    if (userType === "CLIENT") {
        const getUserData = await findUserData(userId);

        if (!getUserData.success) {
            throw new ResponseError(404, getUserData.message);
        }

        validatedData.corporate_id = getUserData.data.corporate_id;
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

    const countData = await prismaClient.leave_types.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) {
        throw new ResponseError(404, "Tidak ditemukan");
    }

    try {
        const listData = await prismaClient.leave_types.findMany({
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
                },
                leave_type_details: {
                    select: {
                        leave_deduction_type_id: true,
                        leave_deduction_types: {
                            select: {
                                leave_deduction_type_id: true,
                                name: true,
                                reff_name: true
                            }
                        }
                    }
                }
            }
        });

        if (!listData) {
            throw new Error("Belum ada permission type yang terdaftar");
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
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listpermissionType", er.message);
        return createErrorLog;
    }
};

const updatePermissionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(updatePermissionTypeValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, "Not user data found");

        if (userData.data.employees.department_id !== "1") {
            throw new ResponseError(403, "Only HR can change data");
        }

        validatedData.corporate_id = userData.data.corporate_id;
    }

    const filters = [];

    filters.push({
        leave_type_id: validatedData.leave_type_id
    });

    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    const countData = await prismaClient.leave_types.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) throw new ResponseError(404, "No data found");

    const filter2 = [];
    filter2.push({
        leave_type_id: { not: validatedData.leave_type_id }
    });

    filter2.push({
        name: validatedData.name
    });

    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filter2.push({
            corporate_id: validatedData.corporate_id
        });
    }

    const countExistData = await prismaClient.leave_types.count({
        where: {
            AND: filter2
        }
    });

    if (countExistData !== 0) throw new ResponseError(404, "Data Already Exist");

    const updatedData = {
        name: validatedData.name,
        require_approval: validatedData.require_approval,
        duration_type: validatedData.duration_type,
        max_duration: validatedData.max_duration,
        require_proof: validatedData.require_proof,
        deduct_from_annual_leave: validatedData.deduct_from_annual_leave,
        min_submission_days: validatedData.min_submission_days,
        same_day_submission: validatedData.same_day_submission,
        approval_level: validatedData.approval_level,
        leave_deduction_status: validatedData.leave_deduction_status,
        updated_by: userId
    };

    try {
        const processUpdateLeaveType = await prismaClient.$transaction(async (prisma) => {
            const updateLeaveType = await prisma.leave_types.update({
                where: {
                    leave_type_id: validatedData.leave_type_id
                },
                data: updatedData
            });

            if (!updateLeaveType) throw new ResponseError(404, "Fail to update");

            if (validatedData.leave_deduction_status === "NO") {
                await prisma.leave_type_details.deleteMany({
                    where: {
                        leave_type_id: validatedData.leave_type_id
                    }
                });
                return updateLeaveType;
            }

            const leaveTypeDetails = await prisma.leave_type_details.findMany({
                where: {
                    leave_type_id: validatedData.leave_type_id
                },
                select: {
                    leave_deduction_type_id: true
                }
            });

            const leaveTypeDetailIds = leaveTypeDetails.map((item) => item.leave_deduction_type_id);
            const insertLeaveTypeDetailData = validatedData.leave_deduction_type_ids.filter((item) => !leaveTypeDetailIds.includes(item));
            const deleteLeaveTypeDetailData = leaveTypeDetailIds.filter((item) => !validatedData.leave_deduction_type_ids.includes(item));

            const insertLeaveTypeDetails = await prisma.leave_type_details.createMany({
                data: insertLeaveTypeDetailData.map((leave_deduction_type_id) => ({
                    leave_type_detail_id: getId(),
                    leave_type_id: validatedData.leave_type_id,
                    leave_deduction_type_id
                }))
            });

            const deleteLeaveTypeDetails = await prisma.leave_type_details.deleteMany({
                where: {
                    leave_type_id: validatedData.leave_type_id,
                    leave_deduction_type_id: {
                        in: deleteLeaveTypeDetailData
                    }
                }
            });

            return updateLeaveType;
        });

        const requestId = getId();
        return ResponseSuccessDetail(processUpdateLeaveType, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "updatePermissionType", er.message);
        return createErrorLog;
    }
};

const detailPermissionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(detailPermissionTypeValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employee_id.department_id !== "1" && userData.data.user_id !== userId) {
            throw new ResponseError(403, "Not Allowed, only HR");
        }
    }

    const filters = [];
    filters.push({
        leave_type_id: validatedData.leave_type_id
    });

    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    const leaves_data = await prismaClient.leave_types.findFirst({
        where: {
            AND: filters
        },
        include: {
            corporates: {
                select: {
                    corporate_id: true,
                    name: true,
                    code: true
                }
            },
            leave_type_details: {
                select: {
                    leave_deduction_type_id: true,
                    leave_deduction_types: {
                        select: {
                            leave_deduction_type_id: true,
                            name: true,
                            reff_name: true
                        }
                    }
                }
            }
        }
    });

    if (!leaves_data) throw new ResponseError(404, "Data not found");

    const requestId = getId();
    return ResponseSuccessDetail(leaves_data, requestId);
};

const registerPermissionDeductionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(registerPermissionDeductionTypeValidation, request);

    if (userType === "CLIENT") {
        throw new ResponseError(403, "Not Allowed");
    }

    const filters = [];

    filters.push({
        name: validatedData.name,
        reff_name: validatedData.reff_name
    });

    const checkData = await prismaClient.leave_deduction_types.count({
        where: {
            AND: filters
        }
    });

    if (checkData !== 0) {
        throw new ResponseError(409, "Tipe potongan perijinan sudah terdaftar");
    }

    const createData = {
        leave_deduction_type_id: getId(),
        name: validatedData.name,
        reff_name: validatedData.reff_name,
        created_by: userId,
        updated_by: userId
    };

    try {
        const processCreateLeaveDeductionType = await prismaClient.$transaction(async (prisma) => {
            const insertLeaveDeductionType = await prisma.leave_deduction_types.create({
                data: createData
            });
            if (!insertLeaveDeductionType) {
                throw new Error("Fail create permission deduction type");
            }
            return insertLeaveDeductionType;
        });
        if (processCreateLeaveDeductionType) {
            const requestId = getId();
            return ResponseSuccessDetail(processCreateLeaveDeductionType, requestId);
        } else {
            throw new Error("Fail create permission deduction type");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "registerPermissionDeductionType", er.message);
        return createErrorLog;
    }
};

const updatePermissionDeductionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;
    const validatedData = validate(updatePermissionDeductionTypeValidation, request);
    if (userType === "CLIENT") {
        return ResponseError(403, "Not Allowed");
    }
    const filters = [];
    filters.push({
        leave_deduction_type_id: validatedData.leave_deduction_type_id
    });
    const countData = await prismaClient.leave_deduction_types.count({
        where: {
            AND: filters
        }
    });
    if (countData === 0) throw new ResponseError(404, "No data found");
    const filter2 = [];
    filter2.push({
        leave_deduction_type_id: { not: validatedData.leave_deduction_type_id }
    });
    filter2.push({
        reff_name: validatedData.reff_name
    });
    const countExistData = await prismaClient.leave_deduction_types.count({
        where: {
            AND: filter2
        }
    });
    if (countExistData !== 0) throw new ResponseError(404, "Data Already Exist");

    const updatedData = {
        name: validatedData.name,
        reff_name: validatedData.reff_name,
        updated_by: userId
    };
    try {
        const processUpdateLeaveDeductionType = await prismaClient.leave_deduction_types.update({
            where: {
                leave_deduction_type_id: validatedData.leave_deduction_type_id
            },
            data: updatedData
        });
        if (!processUpdateLeaveDeductionType) throw new ResponseError(404, "Fail to update");
        const requestId = getId();
        return ResponseSuccessDetail(processUpdateLeaveDeductionType, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "updatePermissionDeductionType", er.message);
        return createErrorLog;
    }
};

const listPermissionDeductionType = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listPermissionDeductionTypeValidation, newRequest);

    const skip = (validatedData.page - 1) * validatedData.limit;
    const filters = [];
    if (validatedData.q !== null) {
        filters.push({
            name: { contains: validatedData.q }
        });
    }

    const countData = await prismaClient.leave_deduction_types.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) throw new ResponseError(404, "No data found");

    try {
        const listData = await prismaClient.leave_deduction_types.findMany({
            where: {
                AND: filters
            },
            take: validatedData.limit,
            skip: skip
        });
        if (!listData) throw new Error("Belum ada permission deduction type yang terdaftar");
        const requestId = getId();
        const paging = {
            page: validatedData.page,
            total_data: countData,
            total_page: Math.ceil(countData / validatedData.limit)
        };
        return ResponseSuccessList(listData, paging, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listPermissionDeductionType", er.message);
        return createErrorLog;
    }
};

const createPermissionRequest = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(createPermissionRequestValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, `No user data found`);

        validatedData.corporate_id = userData.data.corporate_id;
        validatedData.max_permission_req_per_year = userData.data.corporates.max_permission_req_per_year;
        validatedData.department_id = userData.data.employees.department_id;
    } else {
        throw new ResponseError(403, "Only for CLIENT");
    }

    const leave_type_data = await prismaClient.leave_types.findFirst({
        where: {
            AND: [{ leave_type_id: validatedData.leave_type_id }, { corporate_id: validatedData.corporate_id }, { status: "ACTIVE" }, { deleted: "NO" }]
        }
    });

    if (!leave_type_data) throw new ResponseError(404, `No leave type data found`);

    const startDateUtc = parseISO(validatedData.start_date);
    const endDateUtc = parseISO(validatedData.end_date);

    const sekarang = new Date();

    /* if (isBefore(startDateUtc, sekarang)) {
        throw new ResponseError(403, "Start date tidak boleh kurang dari tanggal sekarang");
    } */

    if (isBefore(endDateUtc, startDateUtc)) {
        throw new ResponseError(403, "End date tidak boleh kurang dari start date");
    }

    const diffDay = differenceInDays(endDateUtc, startDateUtc);
    const diffTime = differenceInHours(endDateUtc, startDateUtc);

    if (leave_type_data.same_day_submission === "NO") {
        // harus cek min submission day
        // cek selisih tanggal sekarang dan tanggal ijin, jika melebihi min_submission_day throw error
        const tanggalSubmission = new Date();

        const diffSubmissionDate = differenceInDays(startDateUtc, tanggalSubmission);

        // console.log(diffSubmissionDate);

        if (diffSubmissionDate < leave_type_data.min_submission_days) throw new ResponseError(504, `Minimal Submission Date H-${leave_type_data.min_submission_days}`);
    }

    // console.log(diffDay);
    // return;

    if (leave_type_data.duration_type === "DAY") {
        if (diffDay === 0) {
            throw new ResponseError(403, "Durasi Fail");
        }

        if (diffDay > leave_type_data.max_duration) {
            throw new ResponseError(403, "Durasi melebihi batas ijin");
        }

        validatedData.duration = diffDay;
    }

    if (leave_type_data.duration_type === "HOUR") {
        if (diffTime === 0) {
            throw new ResponseError(403, "Durasi Time Fail");
        }

        if (diffTime > leave_type_data.max_duration) {
            throw new ResponseError(403, "Durasi melebihi batas ijin");
        }

        throw new ResponseError(403, "Not tested yet");

        validatedData.duration = diffTime;
    }

    const leave_request_id = getId();
    let leave_notification_data;

    if (leave_type_data.require_approval === "NO") {
        validatedData.status = "APPROVED";
    } else {
        validatedData.status = "PENDING";
        // CEK USER YANG
        if (leave_type_data.approval_level === "HR") {
            // get user pada corporate ini dengan department 1
            const userList = await findUserListCorporate(validatedData.corporate_id, "1");

            if (!userList.success) throw new ResponseError(404, userList.message);

            const filteredUsers = userList.data.filter((user) => user.user_id !== userId);

            // Buat array leave_notification_data
            leave_notification_data = filteredUsers.map((user) => ({
                leave_notification_id: getId(),
                leave_request_id: leave_request_id,
                recipient_id: user.user_id // Pastikan nama field sesuai dengan database
            }));
        } else if (leave_type_data.approval_level === "TEAM") {
            // get user data pada corporate ini dengan department yang sama dengan corporate user ini
            const userList = await findUserListCorporate(validatedData.corporate_id, validatedData.department_id);
            if (!userList.success) throw new ResponseError(404, userList.message);

            const filteredUsers = userList.data.filter((user) => user.user_id !== userId);

            // Buat array leave_notification_data
            leave_notification_data = filteredUsers.map((user) => ({
                leave_notification_id: getId(),
                leave_request_id: leave_request_id,
                recipient_id: user.user_id
            }));
        } else {
            // get user data TEAM dan HR pada corporate ini
            const userHRList = await findUserListCorporate(validatedData.corporate_id, "1");
            if (!userHRList.success) throw new ResponseError(404, userHRList.message);

            const userList = await findUserListCorporate(validatedData.corporate_id, validatedData.department_id);
            if (!userList.success) throw new ResponseError(404, userList.message);

            // merge userHRList dan userList dengan isi user_id saja
            // Gabungkan kedua array
            const mergedData = [...userHRList.data, ...userList.data];

            // Gunakan Map untuk menghilangkan duplikat berdasarkan user_id
            const uniqueUsers = new Map();
            mergedData.forEach((user) => {
                uniqueUsers.set(user.user_id, user);
            });

            // Konversi kembali ke array dan hilangkan user yang memiliki user_id === userId
            const filteredUsers = Array.from(uniqueUsers.values()).filter((user) => user.user_id !== userId);

            // console.log(filteredUsers);

            // return filteredUsers;
            leave_notification_data = filteredUsers.map((user) => ({
                leave_notification_id: getId(),
                leave_request_id: leave_request_id,
                recipient_id: user.user_id
            }));
        }
    }

    let leaveBalanceData;
    if (leave_type_data.deduct_from_annual_leave === "YES") {
        leaveBalanceData = await prismaClient.leave_balances.findFirst({
            where: {
                AND: [{ user_id: userId }, { balance_year: new Date().getFullYear() }]
            }
        });

        if (leaveBalanceData) {
            if (leaveBalanceData.used > 0 && leaveBalanceData.balance === leaveBalanceData.used) {
                throw new ResponseError(404, "Jatah cuti sudah habis");
            }
        }
    }

    const inputData = {
        leave_request_id: leave_request_id,
        user_id: userId,
        corporate_id: validatedData.corporate_id,
        leave_type_id: validatedData.leave_type_id,
        start_date: startDateUtc,
        end_date: endDateUtc,
        reason: validatedData.reason,
        status: validatedData.status,
        duration: `${validatedData.duration} ${leave_type_data.duration_type}`,
        created_by: userId
    };

    try {
        const processCreateRequest = await prismaClient.$transaction(async (prisma) => {
            const createRequest = await prisma.leave_requests.create({
                data: inputData,
                include: {
                    corporates: {
                        select: {
                            corporate_id: true,
                            name: true,
                            code: true
                        }
                    },
                    leave_types: {
                        select: {
                            name: true
                        }
                    },
                    users: {
                        select: {
                            employees: {
                                select: {
                                    nick_name: true,
                                    departments: {
                                        select: {
                                            department_id: true,
                                            name: true
                                        }
                                    },
                                    roles: {
                                        select: {
                                            role_id: true,
                                            name: true
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            });

            if (!createRequest) throw new Error(`Fail create permission request`);

            if (leave_type_data.deduct_from_annual_leave === "YES") {
                if (leaveBalanceData) {
                    await prisma.leave_balances.update({
                        where: {
                            leave_balance_id: leaveBalanceData.leave_balance_id
                        },
                        data: {
                            used: leaveBalanceData.used + diffDay
                        }
                    });
                } else {
                    if (validatedData.max_permission_req_per_year) {
                        await prisma.leave_balances.create({
                            data: {
                                leave_balance_id: getId(),
                                balance_year: new Date().getFullYear(),
                                balance: validatedData.max_permission_req_per_year,
                                used: diffDay,
                                user_id: userId
                            }
                        });
                    } else {
                    }
                }
            }

            if (leave_notification_data && leave_notification_data.length > 0) {
                // console.log(leave_notification_data);
                await prisma.leave_notifications.createMany({
                    data: leave_notification_data,
                    skipDuplicates: true
                });
            }

            return createRequest;
        });

        if (!processCreateRequest) throw new Error(`Fail create process request`);

        const requestId = getId();
        return ResponseSuccessDetail(processCreateRequest, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "createPermissionRequest", er.message);

        return createErrorLog;
    }
};

const listPermissionRequest = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listPermissionRequestValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") {
            validatedData.user_id = userId;
        }
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];
    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    if (validatedData.user_id && validatedData.user_id !== null) {
        filters.push({
            user_id: validatedData.user_id
        });
    }

    if (validatedData.q !== null) {
        filters.push({
            q: { contains: validatedData.q }
        });
    }

    const countData = await prismaClient.leave_requests.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) throw new ResponseError(404, `no permission found`);

    const listPermissionRequestData = await prismaClient.leave_requests.findMany({
        where: {
            AND: filters
        },
        take: validatedData.limit,
        skip: skip,
        select: {
            leave_request_id: true,
            start_date: true,
            end_date: true,
            status: true,
            leave_types: {
                select: {
                    name: true
                }
            },
            users: {
                select: {
                    user_id: true,
                    employees: {
                        select: {
                            nick_name: true,
                            employee_id: true,
                            departments: {
                                select: {
                                    department_id: true,
                                    name: true
                                }
                            },
                            roles: {
                                select: {
                                    role_id: true,
                                    name: true
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    if (listPermissionRequestData.length === 0) throw new ResponseError(404, `No permission data found`);

    const requestId = getId();
    const paging = {
        page: validatedData.page,
        total_data: countData,
        total_page: Math.ceil(countData / validatedData.limit)
    };

    return ResponseSuccessList(listPermissionRequestData, paging, requestId);
};

const detailPermissionRequest = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    // console.log(request);

    const validatedData = validate(detailPermissionRequestValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;
    }

    const filters = [];

    filters.push({
        leave_request_id: validatedData.leave_request_id
    });

    if (validatedData.corporate_id && validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    const leaveRequestData = await prismaClient.leave_requests.findFirst({
        where: {
            AND: filters
        },
        select: {
            leave_request_id: true,
            start_date: true,
            end_date: true,
            status: true,
            reason: true,
            leave_types: {
                select: {
                    leave_type_id: true,
                    name: true
                }
            },
            users: {
                select: {
                    user_id: true,
                    employees: {
                        select: {
                            nick_name: true,
                            employee_id: true,
                            departments: {
                                select: {
                                    department_id: true,
                                    name: true
                                }
                            },
                            roles: {
                                select: {
                                    role_id: true,
                                    name: true
                                }
                            }
                        }
                    }
                }
            },
            leave_notifications: {
                select: {
                    status: true,
                    approved_at: true,
                    disapproved_at: true,
                    is_notify: true,
                    users: {
                        select: {
                            user_id: true,
                            employees: {
                                select: {
                                    nick_name: true,
                                    departments: {
                                        select: {
                                            name: true
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    });

    if (!leaveRequestData) throw new ResponseError(404, "No data found");

    const requestId = getId();
    return ResponseSuccessDetail(leaveRequestData, requestId);
};

const actionPermissionRequest = async (userAuth, request) => {
    // terdapat action
    // cancel, approve, disapprove
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(actionpermissionRequestValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, "No user data found");

        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        throw new ResponseError(403, "Only for client");
    }

    // jika action cancel maka hanya user pemilik yang bisa melakukannya

    const filters = [];

    filters.push({
        leave_request_id: validatedData.leave_request_id
    });

    filters.push({
        corporate_id: validatedData.corporate_id
    });

    filters.push({
        status: { in: ["PENDING", "PROGRESS"] }
    });

    const leaveRequestData = await prismaClient.leave_requests.findFirst({
        where: {
            AND: filters
        },
        include: {
            leave_types: {
                select: {
                    require_approval: true,
                    duration_type: true,
                    max_duration: true,
                    deduct_from_annual_leave: true,
                    approval_level: true
                }
            }
        }
    });

    if (!leaveRequestData) throw new ResponseError(504, "No data found");

    if (validatedData.action === "CANCEL" && userId !== leaveRequestData.user_id) throw new ResponseError(403, "Not allowed");

    const diffDay = differenceInDays(leaveRequestData.end_date, leaveRequestData.start_date);
    const diffTime = differenceInHours(leaveRequestData.end_date, leaveRequestData.start_date);

    let usageIjin = 1;
    if (leaveRequestData.leave_types.duration_type === "DAY") {
        usageIjin = diffDay;
    } else {
        usageIjin = 1;
    }

    try {
        const processAction = await prismaClient.$transaction(async (prisma) => {
            let updateLeaveRequest;
            if (validatedData.action === "CANCEL") {
                if (userId !== leaveRequestData.user_id) throw new Error(`Only for owner user`);
                // ubah leave menjadi cancel
                // jika type deduction manual, maka kembalikan jatah cuti
                // cek data cuti yang diisi, duration berapa hari
                // cek data leave_balance
                const leaveBalanceData = await prisma.leave_balances.findFirst({
                    where: {
                        AND: [
                            { user_id: leaveRequestData.user_id },
                            {
                                balance_year: new Date(leaveRequestData.start_date).getFullYear()
                            }
                        ]
                    }
                });

                // console.log(leaveBalanceData);

                if (leaveBalanceData && leaveRequestData.leave_types.deduct_from_annual_leave === "YES") {
                    await prisma.leave_balances.update({
                        where: {
                            leave_balance_id: leaveBalanceData.leave_balance_id
                        },
                        data: {
                            used: leaveBalanceData.used - usageIjin
                        }
                    });
                }

                updateLeaveRequest = await prisma.leave_requests.update({
                    where: {
                        leave_request_id: validatedData.leave_request_id
                    },
                    data: {
                        status: "CANCELLED"
                    },
                    include: {
                        users: {
                            select: {
                                employees: {
                                    select: {
                                        nick_name: true
                                    }
                                }
                            }
                        },
                        corporates: {
                            select: {
                                code: true,
                                name: true
                            }
                        },
                        leave_types: {
                            select: {
                                name: true
                            }
                        }
                    }
                });
            } else if (validatedData.action === "REJECT") {
                if (userId === leaveRequestData.user_id) throw new Error(`Not Allowed reject their own permission`);
                // cek user id ada gak di data notification dengan request id tesebut
                const leaveNotificationData = await prisma.leave_notifications.findFirst({
                    where: {
                        AND: [{ leave_request_id: validatedData.leave_request_id }, { recipient_id: userId }, { status: "PENDING" }]
                    }
                });

                if (!leaveNotificationData) throw new Error(`No data found on leave approval member`);

                await prisma.leave_notifications.update({
                    where: {
                        leave_notification_id: leaveNotificationData.leave_notification_id
                    },
                    data: {
                        status: "DISAPPROVED",
                        disapproved_at: new Date()
                    }
                });

                const leaveBalanceData = await prisma.leave_balances.findFirst({
                    where: {
                        AND: [
                            { user_id: leaveRequestData.user_id },
                            {
                                balance_year: new Date(leaveRequestData.start_date).getFullYear()
                            }
                        ]
                    }
                });

                if (leaveBalanceData && leaveRequestData.leave_types.deduct_from_annual_leave === "YES") {
                    await prisma.leave_balances.update({
                        where: {
                            leave_balance_id: leaveBalanceData.leave_balance_id
                        },
                        data: {
                            used: leaveBalanceData.used - usageIjin
                        }
                    });
                }

                updateLeaveRequest = await prisma.leave_requests.update({
                    where: {
                        leave_request_id: validatedData.leave_request_id
                    },
                    data: {
                        status: "REJECTED"
                    },
                    include: {
                        users: {
                            select: {
                                employees: {
                                    select: {
                                        nick_name: true
                                    }
                                }
                            }
                        },
                        corporates: {
                            select: {
                                code: true,
                                name: true
                            }
                        },
                        leave_types: {
                            select: {
                                name: true
                            }
                        }
                    }
                });
            } else {
                if (userId === leaveRequestData.user_id) throw new Error(`Not Allowed Approve their own permission`);

                const leaveNotificationData = await prisma.leave_notifications.findFirst({
                    where: {
                        AND: [{ leave_request_id: validatedData.leave_request_id }, { recipient_id: userId }, { status: "PENDING" }]
                    }
                });

                if (!leaveNotificationData) throw new Error(`No data found on leave approval member`);

                await prisma.leave_notifications.update({
                    where: {
                        leave_notification_id: leaveNotificationData.leave_notification_id
                    },
                    data: {
                        status: "APPROVED",
                        approved_at: new Date()
                    }
                });

                const cekUserNegative = await prisma.leave_notifications.count({
                    where: {
                        AND: [{ leave_request_id: validatedData.leave_request_id }, { status: { in: ["PENDING", "DISAPPROVED"] } }, { recipient_id: { not: userId } }]
                    }
                });

                let newLeaveRequestStatus;
                if (cekUserNegative === 0) {
                    newLeaveRequestStatus = "APPROVED";
                } else {
                    newLeaveRequestStatus = "PROGRESS";
                }

                updateLeaveRequest = await prisma.leave_requests.update({
                    where: {
                        leave_request_id: validatedData.leave_request_id
                    },
                    data: {
                        status: newLeaveRequestStatus
                    },
                    include: {
                        users: {
                            select: {
                                employees: {
                                    select: {
                                        nick_name: true
                                    }
                                }
                            }
                        },
                        corporates: {
                            select: {
                                code: true,
                                name: true
                            }
                        },
                        leave_types: {
                            select: {
                                name: true
                            }
                        }
                    }
                });
            }

            if (!updateLeaveRequest) throw new Error(`Fail update request`);

            return updateLeaveRequest;
        });

        if (processAction) {
            return ResponseSuccessDetail(processAction, getId());
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "actionPermissionRequest", er.message);
        return createErrorLog;
    }
};

export default {
    registerPermissionType,
    listPermissionType,
    updatePermissionType,
    detailPermissionType,
    registerPermissionDeductionType,
    updatePermissionDeductionType,
    listPermissionDeductionType,
    createPermissionRequest,
    listPermissionRequest,
    detailPermissionRequest,
    actionPermissionRequest
};
