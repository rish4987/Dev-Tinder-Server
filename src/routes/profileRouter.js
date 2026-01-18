import express from "express";
import { validateProfileData } from "../utils/validation.js";
import authMiddleware from "../middlewares/auth.js";

const profileRouter = express.Router();


profileRouter.get("/profile/View", authMiddleware, async (req, res) => {
  const user = req.user;

  res.status(200).json({
    profile: {
      firstName: user.firstName,
      lastName: user.lastName,
      emailId: user.emailId,
      photoUrl: user.photoUrl,
      age: user.age,
      gender: user.gender,
      about: user.about,
      skills: user.skills,
    },
  });
});


profileRouter.patch("/profile/edit", authMiddleware, async (req, res) => {
  try {
    const errors = validateProfileData(req);
    if (errors.length > 0) {
      return res.status(400).json({ errors });
    }

    const user = req.user;

    const allowedFields = [
      "firstName",
      "lastName",
      "age",
      "gender",
      "photoUrl",
      "about",
      "skills",
    ];

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        user[field] = req.body[field];
      }
    });

    await user.save();

    res.status(200).json({
      message: "Profile updated successfully",
      profile: user,
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default profileRouter;
