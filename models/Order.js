import mongoose from "mongoose";

const orderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    amount: { type: Number, required: true },
    status: { type: String, default: "pending" }, // pending, paid
    paymentId: { type: String },
  },
  { timestamps: true }
);

export default mongoose.model("Order", orderSchema);
