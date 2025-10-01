import bankService from "../service/bank-service.js";

const registerBank = async (req, res, next) => {
    try {
        const bank = req.body;
        const result = await bankService.registerBank(req.authUser, bank);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const updateBank = async (req, res, next) => {
    try {
        const bank = req.body;
        const result = await bankService.updateBank(req.authUser, bank);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

const listBank = async (req, res, next) => {
    try {
        const result = await bankService.listBank(req.authUser, req.query);
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
}

export default {
    registerBank,
    updateBank,
    listBank
}