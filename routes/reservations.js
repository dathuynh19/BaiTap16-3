var express = require("express");
var router = express.Router();
let { checkLogin } = require("../utils/authHandler");
let reservationController = require("../controllers/reservations");
let { default: mongoose } = require("mongoose");

// GET /reservations/ - Lấy tất cả reservation của user
router.get("/", checkLogin, async function (req, res, next) {
  try {
    let userId = req.userId;
    let result = await reservationController.GetAllReservations(userId);

    if (result.success) {
      res.status(200).send({
        success: true,
        message: "Lấy danh sách đặt hàng thành công",
        data: result.data,
      });
    } else {
      res.status(400).send({
        success: false,
        message: result.message,
      });
    }
  } catch (error) {
    res.status(500).send({
      success: false,
      message: error.message,
    });
  }
});

// GET /reservations/:id - Lấy 1 reservation của user
router.get("/:id", checkLogin, async function (req, res, next) {
  try {
    let userId = req.userId;
    let reservationId = req.params.id;
    let result = await reservationController.GetOneReservation(
      reservationId,
      userId,
    );

    if (result.success) {
      res.status(200).send({
        success: true,
        message: "Lấy thông tin đặt hàng thành công",
        data: result.data,
      });
    } else {
      res.status(404).send({
        success: false,
        message: result.message,
      });
    }
  } catch (error) {
    res.status(500).send({
      success: false,
      message: error.message,
    });
  }
});

// POST /reservations/reserveACart - Đặt hàng từ giỏ hàng
router.post("/reserveACart", checkLogin, async function (req, res, next) {
  let session = await mongoose.startSession();
  try {
    let userId = req.userId;
    let result = await reservationController.ReserveACart(userId, session);

    if (result.success) {
      res.status(200).send({
        success: true,
        message: result.message,
        data: result.data,
      });
    } else {
      res.status(400).send({
        success: false,
        message: result.message,
      });
    }
  } catch (error) {
    await session.abortTransaction();
    res.status(500).send({
      success: false,
      message: error.message,
    });
  } finally {
    await session.endSession();
  }
});

// POST /reservations/reserveItems - Đặt hàng từ danh sách sản phẩm
// Body: { items: [{ product: "productId", quantity: number }] }
router.post("/reserveItems", checkLogin, async function (req, res, next) {
  let session = await mongoose.startSession();
  try {
    let userId = req.userId;
    let { items } = req.body;
    let result = await reservationController.ReserveItems(
      userId,
      items,
      session,
    );

    if (result.success) {
      res.status(200).send({
        success: true,
        message: result.message,
        data: result.data,
      });
    } else {
      res.status(400).send({
        success: false,
        message: result.message,
      });
    }
  } catch (error) {
    await session.abortTransaction();
    res.status(500).send({
      success: false,
      message: error.message,
    });
  } finally {
    await session.endSession();
  }
});

// POST /reservations/cancelReserve/:id - Hủy đặt hàng
router.post("/cancelReserve/:id", checkLogin, async function (req, res, next) {
  let session = await mongoose.startSession();
  try {
    let userId = req.userId;
    let reservationId = req.params.id;
    let result = await reservationController.CancelReserve(
      reservationId,
      userId,
      session,
    );

    if (result.success) {
      res.status(200).send({
        success: true,
        message: result.message,
        data: result.data,
      });
    } else {
      res.status(400).send({
        success: false,
        message: result.message,
      });
    }
  } catch (error) {
    await session.abortTransaction();
    res.status(500).send({
      success: false,
      message: error.message,
    });
  } finally {
    await session.endSession();
  }
});

module.exports = router;
