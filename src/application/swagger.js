import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import path from "path";

const swaggerDocument = YAML.load(path.join(process.cwd(), "src/docs/swagger/openapi.yaml"));

let urltest = "http://localhost:3000";

if(process.env.DEV === "PROD"){
    urltest = "https://api-hris.bisbas.id"
}

swaggerDocument.servers = [
    { url: urltest }  // 👈 ini ganti {{local}}
  ];
  
export const swaggerUiMiddleware = [swaggerUi.serve, swaggerUi.setup(swaggerDocument)];