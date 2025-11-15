
import { Router } from "express";
import { body } from "express-validator";
import { getLogin, postLogin, getRegister, postRegister, postLogout } from "../controllers/auth/authController.js";

const router = Router();

router.get("/login", getLogin);
router.post("/login", postLogin);

router.get("/register", getRegister);
router.post(
  "/register",
  [
    body("username").trim().notEmpty().withMessage("Username required"),
    body("email").isEmail().withMessage("Valid email required").normalizeEmail(),
    body("phone")
      .matches(/^\+?\d{7,15}$/)
      .withMessage("Valid phone number required (7-15 digits, optional +)"),
    body("password").isLength({ min: 6 }).withMessage("Password must be at least 6 characters"),
  ],
  postRegister
);

router.post("/logout", postLogout);

export default router;
