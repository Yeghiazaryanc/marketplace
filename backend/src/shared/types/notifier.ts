import { NotificationType, Prisma } from '@prisma/client';

export interface NotifyPayload {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  metadata?: Prisma.InputJsonObject;
}

export interface DomainNotifier {
  notifyBestEffort(payload: NotifyPayload): Promise<void>;
}