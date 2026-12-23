import {
  BadRequestException,
  Controller,
  Inject,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { sniffMime } from '../verification/file-sniffer';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  ALLOWED_VIDEO_MIME_TYPES,
  MAX_UPLOAD_BYTES,
  MAX_VIDEO_UPLOAD_BYTES,
  STORAGE_SERVICE,
  StorageService,
  userUploadPrefix,
} from './storage.interface';

@ApiTags('files')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('files')
export class FilesController {
  constructor(@Inject(STORAGE_SERVICE) private storage: StorageService) {}

  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 40, ttl: 60_000 } })
  @Post('upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_UPLOAD_BYTES } }))
  async upload(@CurrentUser() user: { id: string }, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');
    // The type comes from the file's own bytes, never the client's
    // Content-Type header: these objects are served publicly, so a script or
    // HTML page labelled image/png must not be stored.
    const mime = sniffMime(file.buffer);
    if (!mime || !ALLOWED_IMAGE_MIME_TYPES.includes(mime)) {
      throw new BadRequestException('Only JPEG, PNG, and WEBP images are allowed');
    }

    const result = await this.storage.upload(file.buffer, file.originalname, mime, userUploadPrefix(user.id));
    return result;
  }

  // Portfolio videos (spec §6) — separate endpoint/limit from the general
  // image upload above, same public-storage pattern.
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('upload-video')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_VIDEO_UPLOAD_BYTES } }))
  async uploadVideo(@CurrentUser() user: { id: string }, @UploadedFile() file: Express.Multer.File) {
    if (!file) throw new BadRequestException('No file provided');
    const mime = sniffMime(file.buffer);
    if (!mime || !ALLOWED_VIDEO_MIME_TYPES.includes(mime)) {
      throw new BadRequestException('Only MP4, WEBM, and MOV videos are allowed');
    }

    const result = await this.storage.upload(file.buffer, file.originalname, mime, userUploadPrefix(user.id));
    return result;
  }
}
