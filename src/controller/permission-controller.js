import permissionService from "../service/permission-service.js";

const registerPermissionType = async (req, res, next) => {
  try {
    const result = await permissionService.registerPermissionType(
      req.authUser,
      req.body
    );

    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const listPermissionType = async (req, res, next) => {
  try {
    const result = await permissionService.listPermissionType(
      req.authUser,
      req.query
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const detailPermissionType = async (req, res, next) => {
  try {
    const request = {};
    request.leave_type_id = req.params.leave_type_id;

    const result = await permissionService.detailPermissionType(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const updatePermissionType = async (req, res, next) => {
  try {
    const request = req.body;
    request.leave_type_id = req.params.leave_type_id;

    const result = await permissionService.updatePermissionType(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const registerPermissionDeductionType = async (req, res, next) => {
  try {
    const result = await permissionService.registerPermissionDeductionType(
      req.authUser,
      req.body
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const updatePermissionDeductionType = async (req, res, next) => {
  try {
    const request = req.body;
    request.leave_deduction_type_id = req.params.leave_deduction_type_id;
    const result = await permissionService.updatePermissionDeductionType(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
}

const listPermissionDeductionType = async (req, res, next) => {
  try {
    const result = await permissionService.listPermissionDeductionType(
      req.authUser,
      req.query
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
}

const createPermissionRequest = async (req, res, next) => {
  try {
    const result = await permissionService.createPermissionRequest(
      req.authUser,
      req.body
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const detailPermissionRequest = async (req, res, next) => {
  try {
    const request = {};
    request.leave_request_id = req.params.leave_request_id;

    const result = await permissionService.detailPermissionRequest(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const listPermissionRequest = async (req, res, next) => {
  try {
    const result = await permissionService.listPermissionRequest(
      req.authUser,
      req.query
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const actionPermissionRequest = async (req, res, next) => {
  try {
    const request = req.body;
    request.leave_request_id = req.params.leave_request_id;

    const result = await permissionService.actionPermissionRequest(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

export default {
  registerPermissionType,
  listPermissionType,
  detailPermissionType,
  updatePermissionType,
  registerPermissionDeductionType,
  updatePermissionDeductionType,
  listPermissionDeductionType,
  createPermissionRequest,
  detailPermissionRequest,
  listPermissionRequest,
  actionPermissionRequest,
};
