
import bcrypt from "bcryptjs";
import { validationResult } from "express-validator";
import User from "../../models/User.js";

export const getRegister = (req, res) => {
  res.render("auth/register", { title: "Register", csrfToken: req.csrfToken() });
};

export const postRegister = async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).render("auth/register", { 
      title: "Register", 
      error: errors.array()[0].msg, 
      csrfToken: req.csrfToken() 
    });
  }

  const { username, email, phone, password } = req.body;
  try {
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(400).render("auth/register", { 
        title: "Register", 
        error: "Email already in use",
        csrfToken: req.csrfToken()
      });
    }

    const existingPhone = await User.findOne({ phone });
    if (existingPhone) {
      return res.status(400).render("auth/register", { 
        title: "Register", 
        error: "Phone already registered",
        csrfToken: req.csrfToken()
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ username, email, phone, passwordHash });

    req.session.user = { 
      id: user._id, 
      username: user.username, 
      email: user.email, 
      phone: user.phone 
    };
    res.redirect("/");
  } catch (e) {
    console.error(e);
    res.status(500).render("auth/register", { 
      title: "Register", 
      error: "Server error",
      csrfToken: req.csrfToken()
    });
  }
};

export const getLogin = (req, res) => {
  res.render("auth/login", { title: "Login", csrfToken: req.csrfToken() });
};

export const postLogin = async (req, res) => {
  const { email, password } = req.body;
  try {
    if (!email || !password) {
      return res.status(400).render("auth/login", { 
        title: "Login", 
        error: "Enter email and password",
        csrfToken: req.csrfToken()
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).render("auth/login", { 
        title: "Login", 
        error: "Invalid credentials",
        csrfToken: req.csrfToken()
      });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(400).render("auth/login", { 
        title: "Login", 
        error: "Invalid credentials",
        csrfToken: req.csrfToken()
      });
    }

    req.session.user = { 
      id: user._id, 
      username: user.username, 
      email: user.email, 
      phone: user.phone 
    };
    const next = req.query.next || "/";
    res.redirect(next);
  } catch (e) {
    console.error(e);
    res.status(500).render("auth/login", { 
      title: "Login", 
      error: "Server error",
      csrfToken: req.csrfToken()
    });
  }
};

export const postLogout = (req, res) => {
  req.session.destroy(() => {
    res.redirect("/");
  });
};
