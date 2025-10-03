const express = require("express");
const router = express.Router();
const { verifyUser } = require("../controllers/userController");
const authMiddleware = require("../middlewares/authMiddleware");

router.get("/me", authMiddleware, verifyUser);
router.get("/:id", async (req, res) => {
  try {
    res.send("User Id");
  } catch (error) {
    console.log("Error: ", error.message);
  }
});

module.exports = router;
