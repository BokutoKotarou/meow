import roleService from "../service/role-service.js";

const createRole = async (req, res, next) => {
  try {
    const result = await roleService.createRole(req.authUser, req.body);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const listRole = async (req, res, next) => {
  try {
    const result = await roleService.listRole(req.authUser, req.query);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const detailRole = async (req, res, next) => {
  try {
    const request = {};
    request.role_id = req.params.role_id;
    const result = await roleService.detailRole(req.authUser, request);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const updateRole = async (req, res, next) => {
  try {
    const request = req.body;
    request.role_id = req.params.role_id;

    const result = await roleService.updateRole(req.authUser, request);
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

export default {
  createRole,
  listRole,
  detailRole,
  updateRole,
};
