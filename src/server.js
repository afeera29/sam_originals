
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import session from "express-session";
import MongoStore from "connect-mongo";
import morgan from "morgan";
import methodOverride from "method-override";
import cookieParser from "cookie-parser";
import csrf from "csurf";
import expressLayouts from "express-ejs-layouts";
import Stripe from "stripe";
import Order from "../models/Order.js";
import nodemailer from "nodemailer";

import authRoutes from "../routes/authRoutes.js";
import shopRoutes from "../routes/shopRoutes.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.join(__dirname, ".."); // project root (samOriginals)

const app = express();

// --- Connect to MongoDB ---
const MONGODB_URI = process.env.MONGODB_URI || "";
if (!MONGODB_URI) console.warn("⚠️  MONGODB_URI missing in .env");
try {
  await mongoose.connect(MONGODB_URI);
  console.log(" Connected to MongoDB");
} catch (err) {
  console.warn("Could not connect to MongoDB (continuing in dev):", err.message);
}

// --- Views & Layouts ---
app.set("view engine", "ejs");
app.set("views", path.join(ROOT, "views"));
app.use(expressLayouts);
app.set("layout", "layouts/main");

// --- Static ---
app.use(express.static(path.join(ROOT, "public")));

// --- Middlewares ---
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride("_method"));
app.use(morgan("dev"));
app.use(cookieParser());

// --- Session store ---
const sessionStore = MongoStore.create({
  mongoUrl: MONGODB_URI,
  collectionName: "sessions",
});

app.use(
  session({
    secret: process.env.SESSION_SECRET || "dev-secret",
    resave: false,
    saveUninitialized: false,
    store: sessionStore,
    cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 },
  })
);

// --- CSRF (use cookie-based tokens) ---
// Skip CSRF for JSON API endpoints starting with /api/
const csrfProtection = csrf({ cookie: true });
app.use((req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  return csrfProtection(req, res, next);
});

// expose locals to all views
app.use((req, res, next) => {
  res.locals.isAuthenticated = !!req.session.user;
  res.locals.user = req.session.user || null;
  res.locals.cart = req.session.cart || [];
  try {
    res.locals.csrfToken = req.csrfToken ? req.csrfToken() : null;
  } catch (e) {
    res.locals.csrfToken = null;
  }
  next();
});
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.NOTIFY_EMAIL,
    pass: process.env.NOTIFY_PASS,
  },
});

app.post(
  "/webhook",
  express.raw({ type: "application/json" }),
  async (req, res) => {
    const sig = req.headers["stripe-signature"];
    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error("Webhook error:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const orderId = session.metadata.orderId;

      const order = await Order.findByIdAndUpdate(
        orderId,
        { status: "paid", paymentId: session.payment_intent },
        { new: true }
      );

      if (order) {
        await transporter.sendMail({
          from: `"SAM Originals" <${process.env.NOTIFY_EMAIL}>`,
          to: process.env.NOTIFY_EMAIL,
          subject: "✅ New Order Paid",
          text: `Order from ${order.name}\nEmail: ${order.email}\nPhone: ${order.phone}\nAmount: $${order.amount}`,
        });
        console.log("Email sent for order:", order._id);
      }
    }

    res.json({ received: true });
  }
);
// --- Routes ---
app.use("/", shopRoutes);
app.use("/", authRoutes);

// 404
app.use((req, res) => {
  res.status(404).render("404", { title: "Not Found" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
