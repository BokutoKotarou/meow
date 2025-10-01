import payrollService from "../service/payroll-service.js";

const registerPayrollEmployee = async (req, res, next) => {
    try {   
        const result = await payrollService.registerPayrollEmployee(req.authUser, req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const updatePayrollEmployee = async (req, res, next) => {
    try {
        const result = await payrollService.updatePayrollEmployee(req.authUser, req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const listPayrollEmployee = async (req, res, next) => {
    try {
        const result = await payrollService.listPayrollEmployee(req.authUser, req.query);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const detailPayrollEmployee = async (req, res, next) => {
    try {
        const result = await payrollService.detailPayrollEmployee(req.authUser, req.query, req.params);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const generatePayrollEmployee = async (req, res, next) => {
    try {
        const result = await payrollService.generatePayrollEmployee(req.authUser, req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const listPayrollHistory = async (req, res, next) => {
    try {
        const result = await payrollService.listPayrollHistory(req.authUser, req.query);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const updatePayrollHistory = async (req, res, next) => {
    try {
        const result = await payrollService.updatePayrollHistory(req.authUser, req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const detailPayrollHistory = async (req, res, next) => {
    try {
        const result = await payrollService.detailPayrollHistory(req.authUser, req.params);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const registerPayrollPayment = async (req, res, next) => {
    try {
        const result = await payrollService.registerPayrollPayment(req.authUser, req.body);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

export default {
    registerPayrollEmployee,
    updatePayrollEmployee,
    listPayrollEmployee,
    generatePayrollEmployee,
    listPayrollHistory,
    updatePayrollHistory,
    detailPayrollEmployee,
    detailPayrollHistory,
    registerPayrollPayment
}