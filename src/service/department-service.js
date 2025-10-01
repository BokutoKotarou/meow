import { validate } from "../validation/validation.js";
import { createDepartmentValidation, listDepartmentValidation, updateDepartmentValidation, detailDepartmentValidation } from "../validation/department-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, generateKey, findUserData, validateDynamicRequiredFields } from "../middleware/custom-function-middleware.js";

const createDepartment = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(createDepartmentValidation, request);

    if (userType === "CLIENT") {
        const getUserData = await findUserData(userId);

        if (!getUserData.success) {
            throw new ResponseError(404, getUserData.message);
        }

        validatedData.corporate_id = getUserData.data.corporate_id;

        if (getUserData.data.employees.department_id !== "1") {
            throw new ResponseError(403, "Only Management Can do this");
        }
    }

    const filters = [];

    if (validatedData.corporate_id) {
        filters.push({
            OR: [{ corporate_id: validatedData.corporate_id }, { corporate_id: null }]
        });
    }

    filters.push({
        name: validatedData.name.toUpperCase(),
        code: validatedData.code.toUpperCase()
    });

    const checkDepartment = await prismaClient.departments.count({
        where: {
            AND: filters
        }
    });

    if (checkDepartment !== 0) {
        throw new ResponseError(409, "Department sudah terdaftar");
    }

    const createDepartmentData = {
        department_id: getId(),
        name: validatedData.name.toUpperCase(),
        code: validatedData.code.toUpperCase(),
        created_by: userId,
        updated_by: userId
    };

    if (validatedData.corporate_id) {
        createDepartmentData.corporate_id = validatedData.corporate_id;
    }

    try {
        const processCreateDepartment = await prismaClient.$transaction(async (prisma) => {
            const createDepartmentGo = await prisma.departments.create({
                data: createDepartmentData,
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

            if (!createDepartmentGo) {
                throw new Error("Gagal mendaftarkan defect");
            }

            return createDepartmentGo;
        });

        if (processCreateDepartment) {
            const newResponse = {
                department_id: processCreateDepartment.department_id,
                name: processCreateDepartment.name,
                code: processCreateDepartment.code,
                corporates: processCreateDepartment.corporates
            };

            const requestId = getId();
            return ResponseSuccessDetail(newResponse, requestId);
        } else {
            throw new Error("Gagal mendaftarkan deparment");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "createDepartment", er.message);
        return createErrorLog;
    }
};

const listDepartment = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listDepartmentValidation, newRequest);

    if (userType === "CLIENT") {
        const getUserData = await findUserData(userId);

        if (!getUserData.success) {
            throw new ResponseError(404, getUserData.message);
        }

        validatedData.corporate_id = getUserData.data.corporate_id;

        if (getUserData.data.employees.department_id !== "1") {
            throw new ResponseError(403, "Only Management Can do this");
        }
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];

    if (validatedData.corporate_id) {
        filters.push({
            OR: [{ corporate_id: validatedData.corporate_id }, { corporate_id: null }]
        });
    }

    if (validatedData.q !== null) {
        filters.push({
            name: { contains: validatedData.q }
        });
    }

    const countData = await prismaClient.departments.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) {
        throw new ResponseError(404, "Tidak ditemukan");
    }

    try {
        const listData = await prismaClient.departments.findMany({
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
            throw new Error("Belum ada defect terdaftar");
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
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listDepartment", er.message);
        return createErrorLog;
    }
};

const updateDepartment = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    // CLIENT
    // only hr can update
    // update data yang nama dan code tidak ada di corporte nya atau milik platform (corporate null)

    const validatedData = validate(updateDepartmentValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(405, userData.message);

        if (userData.data.employees.department_id !== "1") throw new ResponseError(406, "Only HR can update department");

        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        validatedData.corporate_id = null;
    }

    const filterCekDepartment = [];

    filterCekDepartment.push({
        department_id: validatedData.department_id
    });

    filterCekDepartment.push({
        corporate_id: validatedData.corporate_id
    });

    const cekDepartment = await prismaClient.departments.findFirst({
        where: {
            AND: filterCekDepartment
        }
    });

    if (!cekDepartment) throw new ResponseError(405, `Department Not Found`);

    const selectedFilterDepartment = [];

    if (validatedData.corporate_id !== null) {
        selectedFilterDepartment.push({
            OR: [{ corporate_id: null }, { corporate_id: validatedData.corporate_id }]
        });
    }

    selectedFilterDepartment.push({
        department_id: { not: validatedData.department_id }
    });

    selectedFilterDepartment.push({
        OR: [{ name: validatedData.name.toUpperCase() }, { code: validatedData.code.toUpperCase() }]
    });

    const cekSelectedDepartment = await prismaClient.departments.count({
        where: {
            AND: selectedFilterDepartment
        }
    });

    if (cekSelectedDepartment !== 0) throw new ResponseError(504, "Already exist");

    const updateDepartmentData = {
        name: validatedData.name.toUpperCase(),
        code: validatedData.code.toUpperCase(),
        updated_by: userId
    };

    try {
        const updateProcess = await prismaClient.departments.update({
            where: {
                department_id: validatedData.department_id
            },
            data: updateDepartmentData
        });

        if (!updateProcess) throw new Error("Failed to update department");

        const requestId = getId();
        return ResponseSuccessDetail(updateProcess, requestId);
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "updateDepertment", err.message);
        return createErrorLog;
    }
};

const detailDepartment = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(detailDepartmentValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(405, userData.message);

        if (userData.data.employees.department_id !== "1") throw new ResponseError(404, "Only Management Can see details");

        validatedData.corporate_id = userData.data.corporate_id;
    }

    const filters = [];
    filters.push({
        department_id: validatedData.department_id
    });

    if (validatedData.corporate_id) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    try {
        const departmentData = await prismaClient.departments.findFirst({
            where: {
                AND: filters
            },
            select: {
                department_id: true,
                name: true,
                code: true,
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                }
            }
        });

        if (!departmentData) throw new Error(405, `Fail get detail data`);

        const requestId = getId();
        return ResponseSuccessDetail(departmentData, requestId);
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "detailDepartment", err.message);
        return createErrorLog;
    }
};

export default {
    createDepartment,
    listDepartment,
    updateDepartment,
    detailDepartment
};
