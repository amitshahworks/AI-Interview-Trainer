const express = require("express");
const protect = require("../middleware/authMiddleware");
const {
  getCareerCoachPlan,
  refreshCareerCoachPlan,
  enhanceCareerCoachPlan,
  updateCoachTask,
} = require("../controllers/careerCoachController");

const router = express.Router();

router.get("/", protect, getCareerCoachPlan);
router.post("/refresh", protect, refreshCareerCoachPlan);
router.post("/enhance", protect, enhanceCareerCoachPlan);
router.put("/tasks/:taskId", protect, updateCoachTask);

module.exports = router;
