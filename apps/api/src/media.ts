export const MAX_FILE_SIZE = 5 * 1024 * 1024;
export const CLOUDINARY_SIGNATURE_TTL = 3600;
export const UPLOAD_TICKET_TTL = 300;

export type ImageType =
  | "image/jpeg"
  | "image/png"
  | "image/webp";

export interface UploadTicket {
  uploadId: string;
  authorUid: string;
  stagingKey: string;
  deliveryKey: string;
  mediaUrl: string;
  contentType: ImageType;
  size: number;
  expiresAt: number;
}

export interface TicketPort {
  create(ticket: UploadTicket): Promise<void>;

  claim(
    uploadId: string,
    authorUid: string
  ): Promise<UploadTicket | null>;
}

export interface PostInput {
  authorUid: string;
  mediaUrl: string;
  caption: string;
}

export interface PostRecord extends PostInput {
  createdAt?: Date;
  updatedAt?: Date;
  _id: string;
}

export interface PostPort {
  create(input: PostInput): Promise<PostRecord>;
  list(): Promise<PostRecord[]>;
}

export interface AppDependencies {
  verifyToken(token: string): Promise<string>;
  tickets: TicketPort;
  posts: PostPort;
}

