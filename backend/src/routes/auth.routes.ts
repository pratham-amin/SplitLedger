
import { Router } from "express";
import { getUserById } from "../services/auth.service.js";
import {
  login,
  logout,
  register,
} from "../controllers/auth.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/register", register);
router.post("/login", login);
router.post("/logout", logout);




// Inside the router:
router.get("/me", authenticate, async (req, res) => {
  try {
    const user = await getUserById(
      (req as typeof req & { user: { id: string } }).user.id,
    );

    if (!user) {
      res.clearCookie("splitledger_token", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        path: "/",
      });

      res.status(401).json({
        success: false,
        message: "User account not found.",
      });
      return;
    }

    res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Current user error:", error);
    res.status(500).json({
      success: false,
      message: "Unable to retrieve your account.",
    });
  }
});


export default router;
