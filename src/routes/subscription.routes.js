import { Router } from "express";
import { verifyJWT } from "../middlewares/auth.middleware";
import {
    getUserChannelSubscribers,
    toggleSubscription,
} from "../controllers/subscription.controller";

const router = Router();

router.use(verifyJWT);

router
    .route("/c/:channelId")
    .get(getUserChannelSubscribers)
    .patch(toggleSubscription);

router.route("/u/:subscribedId").get(getUserChannelSubscribers);

export default router;
