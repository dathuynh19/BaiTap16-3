let reservationModel = require("../schemas/reservations");
let cartModel = require("../schemas/cart");
let productModel = require("../schemas/products");
let { default: mongoose } = require("mongoose");

module.exports = {
  // Lấy tất cả reservation của user
  GetAllReservations: async function (userId) {
    try {
      let reservations = await reservationModel
        .find({
          user: userId,
        })
        .populate("user")
        .populate("items.product");
      return {
        success: true,
        data: reservations,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  },

  // Lấy 1 reservation của user
  GetOneReservation: async function (reservationId, userId) {
    try {
      let reservation = await reservationModel
        .findOne({
          _id: reservationId,
          user: userId,
        })
        .populate("user")
        .populate("items.product");

      if (!reservation) {
        return {
          success: false,
          message: "Không tìm thấy đơn đặt hàng",
        };
      }
      return {
        success: true,
        data: reservation,
      };
    } catch (error) {
      return {
        success: false,
        message: error.message,
      };
    }
  },

  // Đặt hàng từ giỏ hàng
  ReserveACart: async function (userId, session) {
    let transaction = session.startTransaction();
    try {
      // Lấy giỏ hàng hiện tại của user
      let currentCart = await cartModel
        .findOne({
          user: userId,
        })
        .session(session);

      if (!currentCart || currentCart.items.length === 0) {
        await session.abortTransaction();
        return {
          success: false,
          message: "Giỏ hàng trống",
        };
      }

      // Chuẩn bị dữ liệu cho reservation
      let reservationItems = [];
      let totalAmount = 0;

      for (let item of currentCart.items) {
        let product = await productModel
          .findById(item.product)
          .session(session);

        if (!product || product.isDeleted) {
          await session.abortTransaction();
          return {
            success: false,
            message: `Sản phẩm ${item.product} không tồn tại`,
          };
        }

        let subtotal = product.price * item.quantity;
        reservationItems.push({
          product: item.product,
          quantity: item.quantity,
          price: product.price,
          subtotal: subtotal,
        });
        totalAmount += subtotal;
      }

      // Kiểm tra xem user đã có reservation chưa
      let existingReservation = await reservationModel
        .findOne({
          user: userId,
          status: "actived",
        })
        .session(session);

      let reservation;
      if (existingReservation) {
        // Cập nhật reservation cũ
        existingReservation.items = reservationItems;
        existingReservation.totalAmount = totalAmount;
        existingReservation.ExpiredAt = new Date(
          Date.now() + 24 * 60 * 60 * 1000,
        ); // Hết hạn sau 24h
        reservation = await existingReservation.save({ session });
      } else {
        // Tạo reservation mới
        reservation = new reservationModel({
          user: userId,
          items: reservationItems,
          totalAmount: totalAmount,
          status: "actived",
          ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });
        reservation = await reservation.save({ session });
      }

      // Xóa các item trong giỏ hàng
      currentCart.items = [];
      await currentCart.save({ session });

      await session.commitTransaction();
      return {
        success: true,
        message: "Đặt hàng thành công",
        data: reservation,
      };
    } catch (error) {
      await session.abortTransaction();
      return {
        success: false,
        message: error.message,
      };
    } finally {
      await session.endSession();
    }
  },

  // Đặt hàng từ danh sách sản phẩm
  ReserveItems: async function (userId, items, session) {
    let transaction = session.startTransaction();
    try {
      // Kiểm tra items không trống
      if (!items || items.length === 0) {
        await session.abortTransaction();
        return {
          success: false,
          message: "Danh sách sản phẩm không được trống",
        };
      }

      // Chuẩn bị dữ liệu cho reservation
      let reservationItems = [];
      let totalAmount = 0;

      for (let item of items) {
        // Kiểm tra quantity
        if (!item.product || !item.quantity || item.quantity < 1) {
          await session.abortTransaction();
          return {
            success: false,
            message: "Dữ liệu sản phẩm không hợp lệ",
          };
        }

        let product = await productModel
          .findById(item.product)
          .session(session);

        if (!product || product.isDeleted) {
          await session.abortTransaction();
          return {
            success: false,
            message: `Sản phẩm ${item.product} không tồn tại`,
          };
        }

        let subtotal = product.price * item.quantity;
        reservationItems.push({
          product: item.product,
          quantity: item.quantity,
          price: product.price,
          subtotal: subtotal,
        });
        totalAmount += subtotal;
      }

      // Kiểm tra xem user đã có reservation chưa
      let existingReservation = await reservationModel
        .findOne({
          user: userId,
          status: "actived",
        })
        .session(session);

      let reservation;
      if (existingReservation) {
        // Cập nhật reservation cũ
        existingReservation.items = reservationItems;
        existingReservation.totalAmount = totalAmount;
        existingReservation.ExpiredAt = new Date(
          Date.now() + 24 * 60 * 60 * 1000,
        );
        reservation = await existingReservation.save({ session });
      } else {
        // Tạo reservation mới
        reservation = new reservationModel({
          user: userId,
          items: reservationItems,
          totalAmount: totalAmount,
          status: "actived",
          ExpiredAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });
        reservation = await reservation.save({ session });
      }

      await session.commitTransaction();
      return {
        success: true,
        message: "Đặt hàng thành công",
        data: reservation,
      };
    } catch (error) {
      await session.abortTransaction();
      return {
        success: false,
        message: error.message,
      };
    } finally {
      await session.endSession();
    }
  },

  // Hủy đặt hàng
  CancelReserve: async function (reservationId, userId, session) {
    let transaction = session.startTransaction();
    try {
      let reservation = await reservationModel
        .findOne({
          _id: reservationId,
          user: userId,
        })
        .session(session);

      if (!reservation) {
        await session.abortTransaction();
        return {
          success: false,
          message: "Không tìm thấy đơn đặt hàng",
        };
      }

      // Kiểm tra trạng thái
      if (reservation.status !== "actived") {
        await session.abortTransaction();
        return {
          success: false,
          message: "Chỉ có thể hủy đơn đặt hàng đang hoạt động",
        };
      }

      // Cập nhật trạng thái thành cancelled
      reservation.status = "cancelled";
      await reservation.save({ session });

      await session.commitTransaction();
      return {
        success: true,
        message: "Hủy đơn đặt hàng thành công",
        data: reservation,
      };
    } catch (error) {
      await session.abortTransaction();
      return {
        success: false,
        message: error.message,
      };
    } finally {
      await session.endSession();
    }
  },
};
