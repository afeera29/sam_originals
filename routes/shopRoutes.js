
import Stripe from "stripe";
import Order from "../models/Order.js";
import { Router } from "express";
import nodemailer from "nodemailer";
import {
  getHome,
  getCart,
  postAddToCart,
  postUpdateCart,
  postRemoveFromCart,
  getCheckout,
  postCheckout,
  getSuccess,
  getCancel,
} from "../controllers/shop/shopController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", getHome);

router.get("/cart", getCart);
router.post("/cart/add", postAddToCart);
router.post("/cart/update", postUpdateCart);
router.post("/cart/remove", postRemoveFromCart);

router.get("/checkout", requireAuth, getCheckout);
router.post("/api/checkout", requireAuth, postCheckout);

router.get("/success", getSuccess);
router.get("/cancel", getCancel);


const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.NOTIFY_EMAIL,
    pass: process.env.NOTIFY_PASS,
  },
});

router.post("/api/checkout", async (req, res) => {
  const { name, email, phone, address, paymentMethod } = req.body;

  try {
    // create order in DB (pending by default)
    const order = await Order.create({
      name,
      email,
      phone,
      address,
      amount: 100, // <-- TODO: calculate from cart/session
      status: paymentMethod === "COD" ? "pending" : "initiated",
    });

    if (paymentMethod === "COD") {
      // send yourself an email notification
      await transporter.sendMail({
        from: `"SAM Originals" <${process.env.NOTIFY_EMAIL}>`,
        to: process.env.NOTIFY_EMAIL,
        subject: "🛒 New COD Order",
        text: `COD Order:\nName: ${name}\nEmail: ${email}\nPhone: ${phone}\nAddress: ${address}\nAmount: ${order.amount}`,
      });

      return res.json({ message: "Order placed successfully with Cash on Delivery" });
    }

    if (paymentMethod === "CARD") {
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        mode: "payment",
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: { name: "SAM Originals Order" },
              unit_amount: order.amount * 100,
            },
            quantity: 1,
          },
        ],
        customer_email: email,
        metadata: { orderId: order._id.toString() },
        success_url: `${process.env.DOMAIN}/success`,
        cancel_url: `${process.env.DOMAIN}/cancel`,
      });

      return res.json({ url: session.url });
    }

    return res.status(400).json({ error: "Invalid payment method" });
  } catch (err) {
    console.error("Checkout error:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

export default router;
