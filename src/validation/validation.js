import createAjvInstance from "./ajv-format-validation.js";
import { ResponseError } from "../response/response-error.js";

const ajv = createAjvInstance();

const validate = (schema, request) => {
    const validateFn = ajv.compile(schema);
    const valid = validateFn(request);
    if (!valid) {
        const errorMessages = validateFn.errors.map((err) => `${err.instancePath} ${err.message}`).join(", ");
        throw new ResponseError(400, errorMessages);
    }
    return request;
};

export { validate };
