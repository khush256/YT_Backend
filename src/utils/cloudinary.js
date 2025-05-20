import { v2 as cloudinary } from "cloudinary";
import fs from "fs";

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
});

const uploadOnCloudinary = async (localFilePath) => {
    try {
        if (!localFilePath) return null;
        // upload file on cloudinary
        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "auto",
        });
        // File has been uploaded successfull
        // console.log("File is uploaded on cloudinary: ", response.url);

        fs.unlinkSync(localFilePath);
        return response;
    } catch (error) {
        fs.unlinkSync(localFilePath);
        return null;
    }
};

function extractPublicId(imageUrl) {
    // Split the URL by '/' and get the last part
    const parts = imageUrl.split("/");
    const filename = parts[parts.length - 1]; // "v1625096284/sample.jpg" or "sample.jpg"

    // Remove version prefix (if exists) and file extension
    const publicId = filename.split(".")[0].replace(/^v\d+\//, "");

    return publicId;
}

const deleteFromCloudinary = async (imageUrl) => {
    const publicId = extractPublicId(imageUrl); // "sample"
    console.log(publicId);

    await cloudinary.uploader.destroy(publicId, (error, result) => {
        if (error) {
            throw new ApiError(
                500,
                "existing file could not be deleted from cloudinary"
            );
        }
        console.log(result);
    });
};

export { uploadOnCloudinary, deleteFromCloudinary };
