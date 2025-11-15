
import Stripe from "stripe";
import Product from "../../models/Product.js";

const stripeKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeKey ? new Stripe(stripeKey) : null;

const demoProducts = [
  { id: "p1", name: "T-Shirt Classic", price: 60, image: "/img/tshirt1.png", sizes: ["S", "M", "L", "XL"] },
  { id: "p2", name: "T-Shirt Minimal", price: 100, image: "/img/tshirt2.png", sizes: ["S", "M", "L", "XL"] },
  { id: "p3", name: "T-Shirt Oversize", price: 119, image: "/img/tshirt3.png", sizes: ["S", "M", "L", "XL"] },
];

export const getHome = async (req, res) => {
  const products = await Product.find({ active: true }).catch(() => demoProducts);
  res.render("home", { title: "SAM Originals", products: products.length ? products : demoProducts });
};

export const getCart = (req, res) => {
  const cart = req.session.cart || [];
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  res.render("shop/cart", { title: "Your Cart", cart, total });
};

export const postAddToCart = (req, res) => {
  const { id, name, price, size, image } = req.body;
  if (!req.session.cart) req.session.cart = [];
  const existing = req.session.cart.find((i) => i.id === id && i.size === size);
  if (existing) existing.qty += 1;
  else req.session.cart.push({ id, name, price: Number(price), size, image, qty: 1 });
  res.redirect("/cart");
};

export const postUpdateCart = (req, res) => {
  const { id, size, qty } = req.body;
  if (!req.session.cart) req.session.cart = [];
  req.session.cart = req.session.cart.map((i) =>
    i.id === id && i.size === size ? { ...i, qty: Math.max(1, Number(qty)) } : i
  );
  res.redirect("/cart");
};

export const postRemoveFromCart = (req, res) => {
  const { id, size } = req.body;
  if (!req.session.cart) req.session.cart = [];
  req.session.cart = req.session.cart.filter((i) => !(i.id === id && i.size === size));
  res.redirect("/cart");
};

export const getCheckout = (req, res) => {
  const cart = req.session.cart || [];
  if (!cart.length) return res.redirect("/cart");
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  res.render("shop/checkout", { title: "Checkout", cart, total });
};

export const postCheckout = async (req, res) => {
  const cart = req.session.cart || [];
  if (!cart.length) return res.status(400).json({ error: "Cart empty" });

  const { name, email, address, paymentMethod } = req.body;
  if (paymentMethod === "CARD" && stripe) {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: cart.map((i) => ({
        price_data: {
          currency: "aed",
          product_data: { name: `${i.name} (${i.size})` },
          unit_amount: Math.round(i.price * 100),
        },
        quantity: i.qty,
      })),
      customer_email: email,
      success_url: `${process.env.BASE_URL || "http://localhost:4000"}/success`,
      cancel_url: `${process.env.BASE_URL || "http://localhost:4000"}/cancel`,
    });
    return res.json({ url: session.url });
  }

  req.session.cart = [];
  return res.json({ message: "Order placed (COD). We'll contact you soon!" });
};

export const getSuccess = (req, res) => {
  res.render("shop/success", { title: "Order Success" });
};

export const getCancel = (req, res) => {
  res.render("shop/cancel", { title: "Payment Canceled" });
};
