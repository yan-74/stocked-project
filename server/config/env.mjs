// Load environment variables from .env file

import dotenv from "dotenv";
import process from "node:process";

dotenv.config({ path: process.env.ENV_FILE || ".env" });