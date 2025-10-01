import Ajv from "ajv";
import addFormats from "ajv-formats";

const createAjvInstance = () => {
    const ajv = new Ajv();
    addFormats(ajv);

    // Define a custom format for phone numbers
    ajv.addFormat("phone", {
        type: "string",
        validate: (phoneNumber) => {
            const phoneRegex = /^\+?[1-9]\d{1,14}$/; // Example regex for international phone numbers
            return phoneRegex.test(phoneNumber);
        }
    });

    return ajv;
};

export default createAjvInstance;
