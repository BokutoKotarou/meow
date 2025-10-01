import departmentService from "../service/department-service.js";

const createDepartment = async (req, res, next) => {
  try {
    const result = await departmentService.createDepartment(
      req.authUser,
      req.body
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const listDepartment = async (req, res, next) => {
  try {
    const result = await departmentService.listDepartment(
      req.authUser,
      req.query
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const detailDepartment = async (req, res, next) => {
  try {
    const request = {};
    request.department_id = req.params.department_id;

    const result = await departmentService.detailDepartment(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

const updateDepartment = async (req, res, next) => {
  try {
    const request = req.body;
    request.department_id = req.params.department_id;
    const result = await departmentService.updateDepartment(
      req.authUser,
      request
    );
    res.status(200).json(result);
  } catch (e) {
    next(e);
  }
};

export default {
  createDepartment,
  listDepartment,
  updateDepartment,
  detailDepartment,
};
