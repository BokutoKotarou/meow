import jwt from "jsonwebtoken";
import { releaseSignature } from "../middleware/secure-secret-middleware.js";
import { generateKey } from "../middleware/custom-function-middleware.js";

export const authMiddleware = async (req, res, next) => {
    const authHeader = req.headers.authorization;
  
    if (!authHeader) {
      return res.status(401).json({ errors: "Unauthorized" }).end();
    }
  
    const [bearer, token] = authHeader.split(' ');
  
    if (bearer !== 'Bearer' || !token) {
      return res.status(401).json({ errors: "Unauthorized" }).end();
    }
  
    try {
        const signature_token_secret = generateKey(process.env.SIGNATURE_TOKEN_SECRET);
        const access_token_secret = process.env.ACCESS_TOKEN_SECRET;
        jwt.verify(token, access_token_secret, (err, decoded) => {
            if (err) {
                return res.status(401).json({ errors: "Unauthorized" }).end();
            } else {
                const decrypted_user_data = releaseSignature(decoded.signature.encryptedData, signature_token_secret, decoded.signature.iv);
                req.authUser = decrypted_user_data;
                next();
            }
        });
    } catch (error) {
      // Tangani kesalahan verifikasi token JWT di sini
      return res.status(401).json({ errors: "Unauthorized" }).end();
    }
  };
  
export const wsAuthMiddleware = (socket, request, next) => {
  const urlParams = new URLSearchParams(request.url.split('?')[1]);
  const token = urlParams.get("token");

  if (!token) {
      // console.error("Token is missing");
      return socket.close();
  }

  try {
      const signature_token_secret = generateKey(process.env.SIGNATURE_TOKEN_SECRET);
      const access_token_secret = process.env.ACCESS_TOKEN_SECRET;

      jwt.verify(token, access_token_secret, (err, decoded) => {
          if (err) {
              // console.error("Token verification failed:", err.message);
              return socket.close();
          } else {
              const decrypted_user_data = releaseSignature(decoded.signature.encryptedData, signature_token_secret, decoded.signature.iv);
              socket.user = decrypted_user_data;

              // console.log("User authenticated:", decrypted_user_data);
              next();
          }
      });
  } catch (error) {
      // console.error("Error during WebSocket authentication:", error.message);
      return socket.close();
  }
};