import { FilesController } from './files.controller';

describe('FilesController', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
  let storage: { upload: jest.Mock };
  let controller: FilesController;
  const user = { id: 'user-1' };

  beforeEach(() => {
    storage = { upload: jest.fn().mockResolvedValue({ key: 'k', url: 'u' }) };
    controller = new FilesController(storage as any);
  });

  it('rejects HTML labelled as an image', async () => {
    const file = { buffer: Buffer.from('<script>alert(1)</script>'), originalname: 'a.png', mimetype: 'image/png' } as any;
    await expect(controller.upload(user, file)).rejects.toThrow('Only JPEG');
    await expect(controller.uploadVideo(user, file)).rejects.toThrow('Only MP4');
    expect(storage.upload).not.toHaveBeenCalled();
  });

  it('stores the detected type under the uploader, whatever the client claimed', async () => {
    await controller.upload(user, { buffer: jpeg, originalname: 'a.html', mimetype: 'text/html' } as any);
    expect(storage.upload).toHaveBeenCalledWith(jpeg, 'a.html', 'image/jpeg', 'uploads/user-1');
  });
});
