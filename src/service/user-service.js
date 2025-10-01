import { validate } from "../validation/validation.js";
import {
    registerUserPlatformValidation,
    registerUserCorporateValidation,
    registerUserValidation,
    loginUserValidation,
    listUserValidation,
    detailUserValidation,
    registerUserClientToDeviceValidation,
    getUserDataFromDeviceValidation,
    updateUserDataValidation,
    updateEmployeeDataValidation
} from "../validation/user-validation.js";
import { prismaClient } from "../application/database.js";
import { ResponseError } from "../response/response-error.js";
import { ResponseSuccessDetail, ResponseSuccessList } from "../response/response-success.js";
import { createLog, getId, generateKey, findUserData, validateDynamicRequiredFields } from "../middleware/custom-function-middleware.js";
import { createSignature, releaseSignatureString } from "../middleware/secure-secret-middleware.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import axios from "axios";

const registerUserCorporate = async (request) => {
    const validatedData = validate(registerUserCorporateValidation, request);

    try {
        const checkUser = await prismaClient.users.findFirst({
            where: {
                email: validatedData.email
            }
        });

        if (checkUser) {
            throw new Error("Email already exists");
        }

        const checkCorporate = await prismaClient.corporates.findFirst({
            where: {
                code: validatedData.corporate_code.toUpperCase()
            }
        });

        if (checkCorporate) {
            throw new Error("Corporate already exist");
        }

        const checkEmployee = await prismaClient.employees.findFirst({
            where: {
                AND: [
                    { id_number: validatedData.id_card_number },
                    {
                        users: {
                            some: {
                                status: "ACTIVE"
                            }
                        }
                    }
                ]
            }
        });

        if (checkEmployee) throw new Error(`Employee already exist`);

        const processCreateUserCorporate = await prismaClient.$transaction(async (prisma) => {
            const corporate_id = getId();
            await prisma.corporates.create({
                data: {
                    corporate_id: corporate_id,
                    name: validatedData.corporate_name,
                    code: validatedData.corporate_code.toUpperCase()
                }
            });

            const employee_id = getId();
            await prisma.employees.create({
                data: {
                    employee_id: employee_id,
                    id_number: validatedData.id_card_number,
                    full_name: validatedData.full_name,
                    nick_name: validatedData.nick_name,
                    status: "PERMANENT",
                    id_type: validatedData.id_type,
                    department_id: "1",
                    role_id: "1",
                    hire_date: validatedData.hire_date ?? new Date()
                }
            });

            const userId = getId();
            const createUser = await prisma.users.create({
                data: {
                    user_id: userId,
                    email: validatedData.email,
                    password: await bcrypt.hash(validatedData.password, 10),
                    type: "CLIENT",
                    corporate_id: corporate_id,
                    employee_id: employee_id
                },
                select: {
                    user_id: true,
                    email: true,
                    status: true,
                    type: true,
                    corporates: {
                        select: {
                            name: true,
                            code: true
                        }
                    },
                    employees: {
                        select: {
                            employee_id: true,
                            register_status: true,
                            full_name: true,
                            nick_name: true
                        }
                    }
                }
            });

            if (!createUser) throw new Error(`Fail create employee`);

            return createUser;
        });

        if (processCreateUserCorporate) {
            return ResponseSuccessDetail(processCreateUserCorporate, getId());
        } else {
            throw new Error(`Fail run process create user`);
        }
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", "", "registerUserCorporate", err.message);
        return createErrorLog;
    }
};

const registerUser = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const clientRequiredFields = ["full_name", "nick_name", "status", "id_type", "corporate_id", "department_id", "role_id", "hire_date", "id_card_number"];

    validateDynamicRequiredFields(request, "type", "CLIENT", clientRequiredFields);

    const validatedData = validate(registerUserValidation, request);

    if (userType === "CLIENT") {
        if (validatedData.type === "PLATFORM") throw new ResponseError(405, "CLIENT CANT CREATE PLATFORM LOGIN");

        const getUserData = await findUserData(userId);

        if (!getUserData.success) throw new ResponseError(405, getUserData.message);

        validatedData.corporate_id = getUserData.data.corporate_id;

        if (getUserData.data.employees.department_id !== "1") throw new ResponseError(405, "Only HRD can create user");
    } else {
        if (validatedData.type === "CLIENT") {
            if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
            if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");

            const countCorporate = await prismaClient.corporates.count({
                where: {
                    corporate_id: validatedData.corporate_id
                }
            });

            if (countCorporate === 0) throw new ResponseError(404, `corporate not found`);
        }
    }

    try {
        const countUserData = await prismaClient.users.count({
            where: {
                email: validatedData.email
            }
        });

        if (countUserData !== 0) throw new Error(`user data already exist`);

        if (validatedData.type === "CLIENT") {
            // check department id
            const departmentData = await prismaClient.departments.findFirst({
                where: {
                    department_id: validatedData.department_id
                }
            });

            if (!departmentData) throw new Error(`department data not exist`);

            if (departmentData.corporate_id !== null && departmentData.corporate_id !== validatedData.corporate_id) {
                throw new Error(`Use correct department`);
            }

            // check role
            const roleData = await prismaClient.roles.findFirst({
                where: {
                    role_id: validatedData.role_id
                }
            });

            if (!roleData) throw new Error(`Role not found`);

            if (roleData.corporate_id !== null && roleData.corporate_id !== validatedData.corporate_id) {
                throw new Error(`Use correct role`);
            }

            const countCorporateData = await prismaClient.corporates.count({
                where: {
                    corporate_id: validatedData.corporate_id
                }
            });

            if (countCorporateData === 0) throw new Error(`corporate data not found`);

            const countEmployeeData = await prismaClient.employees.count({
                where: {
                    id_number: validatedData.id_card_number
                }
            });

            if (countEmployeeData !== 0) throw new Error(`Employee already exist`);

            const processCreateUserCorporate = await prismaClient.$transaction(async (prisma) => {
                const employee_id = getId();
                await prisma.employees.create({
                    data: {
                        id_number: validatedData.id_card_number,
                        employee_id: employee_id,
                        full_name: validatedData.full_name,
                        nick_name: validatedData.nick_name,
                        status: validatedData.status,
                        id_type: validatedData.id_type,
                        department_id: validatedData.department_id,
                        role_id: validatedData.role_id,
                        hire_date: validatedData.hire_date ?? new Date()
                    }
                });

                const userId = getId();
                const createUser = await prisma.users.create({
                    data: {
                        user_id: userId,
                        email: validatedData.email,
                        password: await bcrypt.hash(validatedData.password, 10),
                        type: validatedData.type,
                        corporate_id: validatedData.corporate_id,
                        employee_id: employee_id
                    },
                    select: {
                        user_id: true,
                        email: true,
                        status: true,
                        type: true,
                        corporates: {
                            select: {
                                corporate_id: true,
                                name: true,
                                code: true
                            }
                        },
                        employees: {
                            select: {
                                employee_id: true,
                                register_status: true,
                                full_name: true,
                                nick_name: true,
                                hire_date: true,
                                departments: {
                                    select: {
                                        name: true
                                    }
                                },
                                roles: {
                                    select: {
                                        name: true
                                    }
                                }
                            }
                        }
                    }
                });

                if (!createUser) throw new Error(`Fail create user`);

                return createUser;
            });

            if (processCreateUserCorporate) {
                return ResponseSuccessDetail(processCreateUserCorporate, getId());
            } else {
                throw new Error(`Fail run process create user`);
            }
        } else {
            const processCreateUserPlatform = await prismaClient.users.create({
                data: {
                    user_id: getId(),
                    email: validatedData.email,
                    password: await bcrypt.hash(validatedData.password, 10),
                    type: validatedData.type
                },
                select: {
                    user_id: true,
                    email: true,
                    status: true,
                    type: true
                }
            });

            if (!processCreateUserPlatform) throw new Error(`Fail create platform user`);

            return ResponseSuccessDetail(processCreateUserPlatform, getId());
        }
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", "", "registerUser", err.message);
        return createErrorLog;
    }
};

const loginUser = async (request) => {
    const validatedData = validate(loginUserValidation, request);

    const checkUser = await prismaClient.users.findFirst({
        where: {
            email: validatedData.email,
            status: "ACTIVE"
        },
        select: {
            user_id: true,
            email: true,
            password: true,
            type: true,
            corporate_id: true,
            corporates: {
                select: {
                    code: true,
                    name: true
                }
            },
            employees: {
                select: {
                    employee_id: true,
                    full_name: true,
                    nick_name: true,
                    id_type: true,
                    departments: {
                        select: {
                            department_id: true,
                            code: true,
                            name: true
                        }
                    },
                    roles: {
                        select: {
                            name: true
                        }
                    },
                    register_status: true,
                    hire_date: true
                }
            }
        }
    });

    if (!checkUser) {
        throw new ResponseError(404, "User not found");
    }

    // console.log(checkUser);

    const isPasswordValid = await bcrypt.compare(validatedData.password, checkUser.password);
    if (!isPasswordValid) {
        throw new ResponseError(401, "Username or password wrong");
    }

    const signature_token_secret = generateKey(process.env.SIGNATURE_TOKEN_SECRET);

    const user_data_process = {
        userId: checkUser.user_id,
        userType: checkUser.type
    };

    const encrypted_user_data = createSignature(user_data_process, signature_token_secret);

    const access_token_secret = process.env.ACCESS_TOKEN_SECRET;

    const token = jwt.sign({ signature: encrypted_user_data }, access_token_secret, { expiresIn: "10h" });

    let userResponse = {
        user_id: checkUser.user_id,
        email: checkUser.email,
        type: checkUser.type,
        token: token
    };

    if (checkUser.type === "CLIENT") {
        userResponse = {
            ...userResponse,
            corporates: {
                corporate_id: checkUser.corporate_id,
                code: checkUser.corporates.code,
                name: checkUser.corporates.name
            },
            employees: {
                employee_id: checkUser.employees.employee_id,
                roles: checkUser.employees.roles.name,
                register_status: checkUser.employees.register_status,
                nick_name: checkUser.employees.nick_name,
                id_type: checkUser.employees.id_type,
                departments: {
                    department_id: checkUser.employees.departments.department_id,
                    name: checkUser.employees.departments.name,
                    code: checkUser.employees.departments.code
                }
            }
        };
    }

    const requestId = getId();
    return ResponseSuccessDetail(userResponse, requestId);
};

const registerUserPlatform = async (request) => {
    const validatedData = validate(registerUserPlatformValidation, request);

    const checkUser = await prismaClient.users.findFirst({
        where: {
            email: validatedData.email
        }
    });

    if (checkUser) {
        throw new ResponseError(409, "Email sudah terdaftar");
    }

    const createUserData = await prismaClient.users.create({
        data: {
            user_id: getId(),
            email: validatedData.email,
            password: await bcrypt.hash(validatedData.password, 10),
            type: "PLATFORM"
        },
        select: {
            user_id: true,
            status: true,
            type: true
        }
    });

    if (!createUserData) throw new ResponseError(504, `Fail create user, try agaian later`);

    const requestId = getId();
    return ResponseSuccessDetail(createUserData, requestId);
};

const listUser = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const newRequest = {
        q: request.q || null,
        corporate_id: request.corporate_id || null,
        page: parseInt(request.page) || 1,
        limit: parseInt(request.limit) || 10,
        type: request.type || null,
        status: request.status || null,
        order_by: request.order_by || "employee_name",
        order_type: request.order_type || "asc",
        employee_status: request.employee_status || null,
        department_id: request.department_id || null
    };

    const validatedData = validate(listUserValidation, newRequest);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, "User data not found");

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") {
            validatedData.user_id = userId;
        }
    }

    const skip = (validatedData.page - 1) * validatedData.limit;

    const filters = [];

    if (validatedData.user_id) {
        filters.push({
            user_id: validatedData.user_id
        });
    }

    if (validatedData.type !== null) {
        filters.push({
            type: validatedData.type
        });
    }

    if (validatedData.status !== null) {
        filters.push({
            status: validatedData.status
        });
    }

    if (validatedData.corporate_id !== null) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    if (validatedData.q !== null) {
        filters.push({
            OR: [{ email: { contains: validatedData.q } }, { employees: { nick_name: { contains: validatedData.q } } }]
        });
    }

    if (validatedData.employee_status !== null) {
        filters.push({
            employees: { status: validatedData.employee_status }
        });
    }

    if (validatedData.department_id !== null) {
        filters.push({
            employees: { department_id: validatedData.department_id }
        });
    }

    const countData = await prismaClient.users.count({
        where: {
            AND: filters
        }
    });

    if (countData === 0) throw new ResponseError(404, "tidak ditemukkan");

    try {
        let orderByClause;

        switch (validatedData.order_by) {
            case "email":
            case "status":
                orderByClause = {
                    [validatedData.order_by]: validatedData.order_type.toLowerCase()
                };
                break;
            case "employee_name":
                orderByClause = {
                    employees: {
                        nick_name: validatedData.order_type.toLowerCase()
                    }
                };
                break;
            default:
                throw new Error("Invalid order_by value");
        }

        const listData = await prismaClient.users.findMany({
            where: {
                AND: filters
            },
            take: validatedData.limit,
            skip: skip,
            select: {
                user_id: true,
                email: true,
                status: true,
                type: true,
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                },
                employees: {
                    select: {
                        employee_id: true,
                        full_name: true,
                        nick_name: true,
                        register_status: true,
                        departments: {
                            select: {
                                department_id: true,
                                name: true,
                                code: true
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
            },
            orderBy: orderByClause
        });

        if (!listData) throw new Error(`no data available`);

        const requestId = getId();
        const paging = {
            page: validatedData.page,
            total_data: countData,
            total_page: Math.ceil(countData / validatedData.limit)
        };

        return ResponseSuccessList(listData, paging, requestId);
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "listUsers", er.message);
        return createErrorLog;
    }
};

const detailUser = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(detailUserValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        validatedData.corporate_id = userData.data.corporate_id;

        if (userData.data.employees.department_id !== "1") {
            if (userId !== validatedData.user_id) throw new ResponseError(405, "Only Managment can see other user");
        }
    }

    const filters = [];

    filters.push({
        user_id: validatedData.user_id
    });

    if (validatedData.corporate_id) {
        filters.push({
            corporate_id: validatedData.corporate_id
        });
    }

    try {
        const userDataSelected = await prismaClient.users.findFirst({
            where: {
                AND: filters
            },
            select: {
                user_id: true,
                email: true,
                status: true,
                type: true,
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                },
                employees: {
                    select: {
                        employee_id: true,
                        full_name: true,
                        nick_name: true,
                        status: true,
                        id_type: true,
                        hire_date: true,
                        id_number: true,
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
        });

        if (!userDataSelected) throw new Error(`Not Found`);

        // let userResponse = {
        //   user_id: userDataSelected.user_id,
        //   email: userDataSelected.email,
        //   type: userDataSelected.type,
        //   status: userDataSelected.status,
        // };

        // if (userDataSelected.type === "CLIENT") {
        //   userResponse = {
        //     ...userResponse,
        //     corporates: {
        //       corporate_id: userDataSelected.corporates.corporate_id,
        //       code: userDataSelected.corporates.code,
        //       name: userDataSelected.corporates.name,
        //     },
        //     employees: {
        //       employee_id: userDataSelected.employees.employee_id,
        //       departments: userDataSelected.employees.departments.name,
        //       roles: userDataSelected.employees.roles.name,
        //       register_status: userDataSelected.employees.register_status,
        //       full_name: userDataSelected.employees.full_name,
        //       nick_name: userDataSelected.employees.nick_name,
        //       id_type: userDataSelected.employees.id_type,
        //       status: userData.employees.status,
        //     },
        //   };
        // }

        const requestId = getId();
        return ResponseSuccessDetail(userDataSelected, requestId);
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "detailUser", err.message);
        return createErrorLog;
    }
};

const updateUser = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(updateUserDataValidation, request);

    let otherUser = false;
    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(404, userData.message);

        if (userData.data.employees.department_id !== "1") {
            if (userId !== validatedData.user_id) throw new ResponseError(405, "Only Managment can update other user");
        }
        otherUser = true;
        validatedData.corporate_id = userData.data.corporate_id;
    } else {
        const selectedUserData = await findUserData(validatedData.user_id);

        if (!selectedUserData.success) throw new ResponseError(404, selectedUserData.message);

        validatedData.corporate_id = selectedUserData.data.corporate_id || "";
    }

    const filterCekUser = [];

    filterCekUser.push({
        user_id: validatedData.user_id
    });

    if (validatedData.corporate_id) {
        filterCekUser.push({
            corporate_id: validatedData.corporate_id
        });
    }

    const existUser = await prismaClient.users.count({
        where: {
            AND: filterCekUser
        }
    });

    if (existUser === 0) throw new ResponseError(404, `No user data found`);

    const existOtherUser = await prismaClient.users.count({
        where: {
            AND: [{ email: validatedData.email }, { user_id: { not: validatedData.user_id } }]
        }
    });

    if (existOtherUser !== 0) throw new ResponseError(409, `Email already exist`);

    const dataToUpdate = {};
    dataToUpdate.email = validatedData.email;
    if (otherUser) dataToUpdate.status = validatedData.status;

    if (validatedData.password && validatedData.password !== null) {
        dataToUpdate.password = await bcrypt.hash(validatedData.password, 10);
    }

    try {
        const processUpdateUser = await prismaClient.users.update({
            where: {
                user_id: validatedData.user_id
            },
            data: dataToUpdate,
            select: {
                user_id: true,
                email: true,
                status: true,
                type: true,
                corporates: {
                    select: {
                        corporate_id: true,
                        name: true,
                        code: true
                    }
                },
                employees: {
                    select: {
                        employee_id: true,
                        full_name: true,
                        nick_name: true,
                        status: true,
                        id_type: true,
                        hire_date: true,
                        id_number: true,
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
        });

        if (!processUpdateUser) throw new Error(`Fail to update`);

        let userResponse = {
            user_id: processUpdateUser.user_id,
            email: processUpdateUser.email,
            type: processUpdateUser.type,
            status: processUpdateUser.status
        };

        if (processUpdateUser.type === "CLIENT") {
            userResponse = {
                ...userResponse,
                corporates: {
                    corporate_id: processUpdateUser.corporates.corporate_id,
                    code: processUpdateUser.corporates.code,
                    name: processUpdateUser.corporates.name
                },
                employees: {
                    employee_id: processUpdateUser.employees.employee_id,
                    departments: processUpdateUser.employees.departments.name,
                    roles: processUpdateUser.employees.roles.name,
                    register_status: processUpdateUser.employees.register_status,
                    full_name: processUpdateUser.employees.full_name,
                    nick_name: processUpdateUser.employees.nick_name,
                    id_type: processUpdateUser.employees.id_type
                }
            };
        }

        const requestId = getId();
        return ResponseSuccessDetail(userResponse, requestId);
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "updateUser", err.message);
        return createErrorLog;
    }
};

const updateEmployee = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(updateEmployeeDataValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);
        if (!userData.success) throw new ResponseError(404, userData.message);

        // if (userData.data.employees.department_id !== "1") {
        //   if (userId !== validatedData.user_id)
        //     throw new ResponseError(405, "Only Managment can update other user");
        // }
        if (userData.data.employees.department_id !== "1") throw new ResponseError(405, "Only Managment can update data user");

        validatedData.corporate_id = userData.data.corporate_id;
    }

    const selectedUserData = await findUserData(validatedData.user_id);

    if (!selectedUserData.success) throw new ResponseError(404, selectedUserData.message);

    if (selectedUserData.data.type !== "CLIENT" || selectedUserData.data.employee_id === null) throw new ResponseError(405, `User data not employee`);

    // if (
    //   selectedUserData.data.employees.id_number !== validatedData.id_card_number
    // ) {
    //   const countEmployeeData = await prismaClient.users.count({
    //     where: {
    //       AND: [
    //         { employees: { id_number: validatedData.id_card_number } },
    //         { corporate_id: selectedUserData.data.corporate_id },
    //         { employee_id: { not: selectedUserData.data.employees.employee_id } },
    //       ],
    //     },
    //   });

    //   if (countEmployeeData !== 0) throw new Error(`Employee already exist`);
    // }

    const dataToUpdate = {};
    dataToUpdate.full_name = validatedData.full_name;
    dataToUpdate.nick_name = validatedData.nick_name;
    // dataToUpdate.id_number = validatedData.id_card_number;
    // dataToUpdate.id_type = validatedData.id_type;
    dataToUpdate.status = validatedData.status;
    dataToUpdate.department_id = validatedData.department_id;
    dataToUpdate.role_id = validatedData.role_id;
    if (validatedData.hire_date !== null) dataToUpdate.hire_date = validatedData.hire_date;

    try {
        const processUpdateEmployee = await prismaClient.employees.update({
            where: {
                employee_id: selectedUserData.data.employees.employee_id
            },
            data: dataToUpdate,
            select: {
                employee_id: true,
                full_name: true,
                nick_name: true,
                id_number: true,
                id_type: true,
                status: true,
                hire_date: true,
                register_status: true,
                departments: {
                    select: {
                        department_id: true,
                        name: true,
                        code: true
                    }
                },
                roles: {
                    select: {
                        role_id: true,
                        name: true
                    }
                }
            }
        });

        if (!processUpdateEmployee) throw new Error(`Fail to update`);

        const requestId = getId();
        return ResponseSuccessDetail(processUpdateEmployee, requestId);
    } catch (err) {
        const requestId = getId();
        const createErrorLog = createLog(requestId, validatedData, "ERROR", userId, "updateEmployee", err.message);
        return createErrorLog;
    }
};
// register user ke mesin
// cek perusahaan sudah punya mesin atau belum
// cek user status register
// data yang diregister dikirim ke semua device yang terdaftar
const registerUserClientToDevices = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    const validatedData = validate(registerUserClientToDeviceValidation, request);

    if (userType === "CLIENT") {
        const userData = await findUserData(userId);

        if (!userData.success) throw new ResponseError(404, userData.message);

        if (userData.data.employees.department_id !== "1") {
            if (userId !== validatedData.user_id) throw new ResponseError(405, "Only Managment can register other user");
        }
    }

    try {
        const processRegisterUserToDevice = await prismaClient.$transaction(async (prisma) => {
            // cek user registered to
            const selectedUserData = await prisma.users.findFirst({
                where: {
                    AND: [{ user_id: validatedData.user_id }, { status: "ACTIVE" }, { type: "CLIENT" }]
                },
                include: {
                    employees: {
                        select: {
                            nick_name: true,
                            id_number: true,
                            register_status: true
                        }
                    }
                }
            });

            if (!selectedUserData) throw new Error(`No data user found`);
            if (!selectedUserData.employees) throw new Error(`Data employee for this user was not found`);
            if (selectedUserData.employees.register_status !== "PENDING") throw new Error(` Employee Status ${selectedUserData.employees.register_status}`);

            // cek device pada corporate_id

            const deviceData = await prisma.devices.findMany({
                where: {
                    AND: [{ corporate_id: selectedUserData.corporate_id }, { status: "ACTIVE" }, { auth_code: { not: null } }]
                }
            });

            if (!deviceData) throw new Error(`No data device found`);
            if (deviceData.length === 0) throw new Error(`No data device found`);

            const url_set_user_info_on_device = `${process.env.URL_PROVIDER_PATH}${process.env.URL_PROVIDER_FILL_USER_DATA}`;
            const url_register_user_on_device = `${process.env.URL_PROVIDER_PATH}${process.env.URL_PROVIDER_REGISTER_USER}`;

            let messageFailProcess = "";
            let messageSuccessProcess = "";
            for (const dt of deviceData) {
                const decrypt_auth_code = releaseSignatureString(dt.auth_code, process.env.SIGNATURE_TOKEN_SECRET);

                const payloadSetUser = {
                    trans_id: getId(),
                    cloud_id: dt.code,
                    data: {
                        pin: selectedUserData.employees.id_number,
                        name: selectedUserData.employees.nick_name,
                        privilege: "1",
                        password: selectedUserData.employees.id_number,
                        template: ""
                    }
                };

                // console.log(payloadSetUser);

                // set user info first before register

                const setUserInfo = await axios.post(url_set_user_info_on_device, payloadSetUser, {
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${decrypt_auth_code}`
                    }
                });

                // console.log(setUserInfo);

                if (setUserInfo.status >= 200 && setUserInfo.status < 300) {
                    if (!setUserInfo.data.success) {
                        messageFailProcess += `Fail Set Info on device ${dt.sn} (${setUserInfo.data.message}), `;
                        continue;
                    }
                } else {
                    messageFailProcess += `Fail connect when set info on device ${dt.sn}, `;
                    continue;
                }

                const payloadRegister = {
                    trans_id: getId(),
                    cloud_id: dt.code,
                    pin: selectedUserData.employees.id_number,
                    verification: "1"
                };

                // console.log(payloadRegister);

                const registerOnline = await axios.post(url_register_user_on_device, payloadRegister, {
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${decrypt_auth_code}`
                    }
                });

                // console.log(registerOnline);

                if (registerOnline.status >= 200 && registerOnline.status < 300) {
                    if (!registerOnline.data.success) {
                        messageFailProcess += `Fail Register on device ${dt.sn} (${registerOnline.data.message}), `;
                    } else {
                        messageSuccessProcess += `Success Register on device ${dt.sn}, `;
                    }
                } else {
                    messageFailProcess += `Fail connect on device ${dt.sn}, `;
                }
            }

            if (!messageFailProcess) {
                const updateUserProcess = await prisma.employees.update({
                    where: {
                        employee_id: selectedUserData.employee_id
                    },
                    data: {
                        register_status: "SUCCESS"
                    }
                });

                if (!updateUserProcess) throw new Error(`Fail update employee`);

                return {
                    success: true,
                    message: `${messageSuccessProcess} ${messageFailProcess}`
                };
            } else {
                return {
                    success: false,
                    message: `${messageSuccessProcess} ${messageFailProcess}`
                };
            }
        });

        if (processRegisterUserToDevice) {
            const requestId = getId();
            return ResponseSuccessDetail(processRegisterUserToDevice, requestId);
        } else {
            throw new Error("Fail register user to devices");
        }
    } catch (er) {
        const requestId = getId();
        const createErrorLog = await createLog(requestId, validatedData, "ERROR", userId, "registerUserClientToDevices", er.message);
        return createErrorLog;
    }
};
// setalah ini akan mendapatakan webhook tipe register online, cek webhook handler

const getUserDataFromDevices = async (userAuth, request) => {
    let userId = userAuth.userId;
    let userType = userAuth.userType;

    let newRequest = {
        corporate_id: request.corporate_id || null
    };

    const validatedData = validate(getUserDataFromDeviceValidation, newRequest);

    if (userType === "CLIENT") {
        const getUserData = await findUserData(userId);

        if (!getUserData.success) throw new ResponseError(405, getUserData.message);

        validatedData.corporate_id = getUserData.data.corporate_id;

        if (getUserData.data.employees.department_id !== "1") {
            throw new ResponseError(405, "Only HRD can get user data");
        }
    } else {
        if (!validatedData.corporate_id) throw new ResponseError(400, "Corporate id is required");
        if (validatedData.corporate_id === null) throw new ResponseError(400, "Corporate id is required");
    }

    const url_get_user_data = `${process.env.URL_PROVIDER_PATH}${process.env.URL_PROVIDER_GET_USER_DATA}`;

    // cek corporate sudah punya device atau belum
    const deviceData = await prismaClient.devices.findMany({
        where: {
            AND: [{ corporate_id: validatedData.corporate_id }, { status: "ACTIVE" }, { auth_code: { not: null } }]
        }
    });

    if (deviceData.length === 0) throw new ResponseError(404, "No active device found");

    let messageFailProcess = "";
    let messageSuccessProcess = "";
    for (const dt of deviceData) {
        const payloadRequest = {
            trans_id: getId(),
            cloud_id: dt.code
        };

        const decrypt_auth_code = releaseSignatureString(dt.auth_code, process.env.SIGNATURE_TOKEN_SECRET);

        const getUserDataRequest = await axios.post(url_get_user_data, payloadRequest, {
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${decrypt_auth_code}`
            }
        });

        if (getUserDataRequest.status >= 200 && getUserDataRequest.status < 300) {
            if (!getUserDataRequest.data.success) {
                messageFailProcess += `Fail get user data on device ${dt.sn}, `;
            } else {
                messageSuccessProcess += `Success get user data on device ${dt.sn}, `;
            }
        } else {
            messageFailProcess += `Fail connect on device ${dt.sn}, `;
        }
    }

    const responseData = {
        success: true,
        message: `${messageSuccessProcess} ${messageFailProcess}`
    };

    const requestId = getId();
    return ResponseSuccessDetail(responseData, requestId);
};

export default {
    registerUserCorporate,
    registerUser,
    registerUserPlatform,
    loginUser,
    listUser,
    detailUser,
    registerUserClientToDevices,
    getUserDataFromDevices,
    updateUser,
    updateEmployee
};
