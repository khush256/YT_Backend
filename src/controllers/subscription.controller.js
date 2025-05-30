import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { asyncHandler } from "../utils/asyncHandler";
import mongoose, { isValidObjectId } from "mongoose";
import { Subscription } from "../models/subscription.model.js";
import { User } from "../models/user.model.js";

const toggleSubscription = asyncHandler(async (req, res) => {
    const { channelId } = req.params;
    // TODO: toggle subscription

    if (!channelId) throw new ApiError(400, "channelId is required");
    if (!isValidObjectId(channelId))
        throw new ApiError(400, "Invalid channelId");
    const channel = await User.findById(channelId);
    if (!channel) throw new ApiError(404, "Channel not found");

    if (channelId === req.user._id.toString())
        throw new ApiError(400, "You cannot subscribe to your own channel");

    const isSubscribed = await Subscription.find({
        channel: channelId,
        subscriber: req.user._id,
    });

    if (isSubscribed.length > 0) {
        await Subscription.deleteOne({
            channel: channelId,
            subscriber: req.user._id,
        });
        return res.status(204).end();
    } else {
        const subscription = await Subscription.create({
            channel: channelId,
            subscriber: req.user._id,
        });
        return res
            .status(201)
            .json(
                new ApiResponse(
                    201,
                    subscription,
                    "Subscribed successfully...!"
                )
            );
    }
});

// controller to return subscriber list of a channel
const getUserChannelSubscribers = asyncHandler(async (req, res) => {
    const { channelId } = req.params;

    if (!channelId) throw new ApiError(400, "channelId is required");
    if (!isValidObjectId(channelId))
        throw new ApiError(400, "Invalid channelId");
    const channel = await User.findById(channelId);
    if (!channel) throw new ApiError(404, "Channel not found");

    if (channelId !== req.user._id.toString())
        throw new ApiError(400, "Unauthorized to access channel subscribers");

    const subscribers = User.aggregate([
        {
            $match: {
                _id: new mongoose.Types.ObjectId(channelId),
            },
        },
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "channel",
                as: "subscribers",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "subscriber",
                            foreignField: "_id",
                            as: "subscribedBy",
                            pipeline: [
                                {
                                    $project: {
                                        username: 1,
                                        _id: 0,
                                    },
                                },
                            ],
                        },
                    },
                    {
                        $unwind: "$subscribedBy",
                    },
                    {
                        $project: {
                            subscribedBy: 1,
                            _id: 0,
                        },
                    },
                ],
            },
        },
        {
            $unwind: "$subscribers",
        },
        {
            $addFields: {
                subscribersCount: {
                    $size: "$subscribers",
                },
            },
        },
        {
            $project: {
                username: 1,
                subscribers: 1,
                subscribersCount: 1,
                _id: 0,
            },
        },
    ]);
    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                subscribers,
                "Subscribers fetched successfully"
            )
        );
});

// controller to return channel list to which user has subscribed
const getSubscribedChannels = asyncHandler(async (req, res) => {
    const { subscriberId } = req.params;

    if (!subscriberId) throw new ApiError(400, "subscriberId is required");
    if (!isValidObjectId(subscriberId))
        throw new ApiError(400, "Invalid subscriberId");
    const subscriber = await User.findById(subscriberId);
    if (!channel) throw new ApiError(404, "Subscriber not found");

    if (subscriberId !== req.user._id.toString())
        throw new ApiError(400, "Unauthorized to access subscribed channels");

    const subscribedChannels = await User.aggregate([
        {
            $match: new mongoose.Types.ObjectId(subscriberId),
        },
        {
            $lookup: {
                from: "subscriptions",
                localField: "_id",
                foreignField: "subscriber",
                as: "subscribedChannels",
                pipeline: [
                    {
                        $lookup: {
                            from: "users",
                            localField: "channel",
                            foreignField: "_id",
                            as: "channels",
                            pipeline: [
                                {
                                    $project: {
                                        username: 1,
                                        _id: 0,
                                    },
                                },
                            ],
                        },
                    },
                    {
                        $unwind: "$channels",
                    },
                    {
                        $project: {
                            channels: 1,
                            _id: 0,
                        },
                    },
                ],
            },
        },
        {
            $unwind: "$subscribedChannels",
        },
        {
            $project: {
                username: 1,
                subscribedChannels: 1,
                _id: 0,
            },
        },
    ]);
    return res
        .status(200)
        .json(
            new ApiResponseI(
                200,
                subscribedChannels,
                "Subscribed channels fetched successfully"
            )
        );
});

export { toggleSubscription, getUserChannelSubscribers, getSubscribedChannels };
