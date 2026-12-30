import { BadRequestException, Controller, Get, HttpCode, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { sniffMessageMime } from '../verification/file-sniffer';
import { VoiceService } from './voice.service';

/** 30 seconds of speech is about 120 KB. */
const MAX_SOUND_BYTES = 1_000_000;

@ApiTags('voice')
@Controller('voice')
export class VoiceController {
  constructor(private voice: VoiceService) {}

  @Get()
  status() {
    return { enabled: this.voice.isEnabled() };
  }

  // Open to visitors, like the AI search it feeds. The sound is not saved.
  @ApiConsumes('multipart/form-data')
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  @HttpCode(200)
  @Post('text')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_SOUND_BYTES, files: 1 } }))
  async toText(@UploadedFile() file?: Express.Multer.File) {
    const mime = file && sniffMessageMime(file.buffer, file.mimetype);
    if (!file || !mime?.startsWith('audio/')) throw new BadRequestException('Send a voice recording.');
    return { text: await this.voice.toText(file.buffer, mime) };
  }
}
