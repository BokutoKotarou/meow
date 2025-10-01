import { validate } from "../validation/validation.js";
import { createRoleValidation, detailRoleValidation, listRoleValidation, updateRoleValidation } from "../validation/role-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, findUserData, validateDynamicRequiredFields } from "../middleware/custom-function-middleware.js";

const createRole = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(createRoleValidation, request);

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
        name: validatedData.name.toUpperCase()
    });

    const checkRole = await prismaClient.roles.count({
        where: {
            AND: filters
        }
    });

    if (checkRole !== 0) {
        throw new ResponseError(409, "Role sudah terdaftar");
    }

    const createRoleData = {
        role_id: getId(),
        name: validatedData.name.toUpperCase()
    };

    if (validatedData.corporate_id) {
        createRoleData.corporate_id = validatedData.corporate_id;
    }

    try {
        const processCreateRole = await prismaClient.$transaction(async (prisma) => {
            const createRoleGo = await prisma.roles.create({
                data: createRoleData,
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

            if (!createRoleGo) {
                throw new Error("Gagal mendaftarkan role");
            }

            return createRoleGo;
        });

        if (processCreateRole) {
            const newResponse = {
                role_id: processCreateRole.role_id,
                name: processCreateRole.name,
                corporates: processCreateRole.corporates
            };

            const requestId = getId();
            return ResponseSuccessDetail(newResponse, requestId);
        } else {
            throw new Error("Gagal mendaftarkan role");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "createRole", er.message);
        return createErrorLog;
    }
};

const listRole = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10
    };

    const validatedData = validate(listRoleValidation, newRequest);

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

    const countData = await prismaClient.roles.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) {
        throw new ResponseError(404, "Tidak ditemukan");
    }

    try {
        const listData = await prismaClient.roles.findMany({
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
            throw new Error("Belum ada role terdaftar");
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
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listRole", er.message);
        return createErrorLog;
    }
};

const updateRole = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(updateRoleValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, "NO user data found");

        if (userData.data.employees.department_id !== "1") throw new ResponseError(403, "Only Management Can do this");

        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        validatedData.corporate_id = null;
    }

    const filterCekRole = [];

    filterCekRole.push({
        role_id: validatedData.role_id
    });

    filterCekRole.push({
        corporate_id: validatedData.corporate_id
    });

    const cekRoleDataOld = await prismaClient.roles.findFirst({
        where: {
            AND: filterCekRole
        }
    });

    if (!cekRoleDataOld) throw new ResponseError(405, "No role found in condition");

    const filterCekRoleNew = [];

    filterCekRoleNew.push({
        name: validatedData.name.toUpperCase()
    });

    if (validatedData.corporate_id !== null) {
        filterCekRoleNew.push({
            OR: [{ corporate_id: null }, { corporate_id: validatedData.corporate_id }]
        });
    }

    filterCekRoleNew.push({
        role_id: { not: validatedData.role_id }
    });

    const cekRoleDataNew = await prismaClient.roles.count({
        where: {
            AND: filterCekRoleNew
        }
    });

    if (cekRoleDataNew !== 0) throw new ResponseError(409, "Role sudah terdaftar");

    try {
        const updateRoleData = await prismaClient.roles.update({
            where: {
                role_id: validatedData.role_id
            },
            data: {
                name: validatedData.name.toUpperCase()
            }
        });

        if (!updateRoleData) throw new Error("Gagal mengupdate role");

        return ResponseSuccessDetail(updateRoleData, getId());
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "updateRole", err.message);
        return createErrorLog;
    }
};

const detailRole = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(detailRoleValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(504, userData.message);

        if (userData.data.employees.department_id !== "1") throw new ResponseError(404, `Only Management`);

        validatedData.corporate_id = userData.data.corporate_id;
    }

    // console.log(validatedData);

    const filterCekRole = [];

    filterCekRole.push({
        role_id: validatedData.role_id
    });

    if (validatedData.corporate_id) {
        filterCekRole.push({
            corporate_id: validatedData.corporate_id
        });
    }

    // console.log(filterCekRole);

    try {
        const roleData = await prismaClient.roles.findFirst({
            where: {
                AND: filterCekRole
            },
            select: {
                name: true,
                role_id: true,
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                }
            }
        });

        // console.log(roleData);

        if (!roleData) throw new Error(`No data found`);

        const requestId = getId();
        return ResponseSuccessDetail(roleData, requestId);
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "detailRole", err.message);
        return createErrorLog;
    }
};

export default {
    createRole,
    listRole,
    updateRole,
    detailRole
};
