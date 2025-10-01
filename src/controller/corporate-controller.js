import corporateService from "../service/corporate-service.js";

const listCorporate = async (req, res, next) => {
    try {
        const result = await corporateService.listCorporate(req.authUser, req.query);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const updateCorporate = async (req, res, next) => {
    try {
        const request = req.body;
        request.corporate_id = req.params.corporate_id;
        const result = await corporateService.updateCorporate(req.authUser, request);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

const detailCorporate = async (req, res, next) => {
    try {
        const request = req.query;
        request.corporate_id = req.params.corporate_id;
        const result = await corporateService.detailCorporate(req.authUser, request);
        res.status(200).json(result);
    } catch (e) {
        next(e);
    }
};

export default {
    listCorporate, updateCorporate, detailCorporate
};