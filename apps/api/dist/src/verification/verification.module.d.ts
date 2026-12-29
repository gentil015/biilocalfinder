import { OnModuleInit } from '@nestjs/common';
import { VerificationService } from './verification.service';
import { LicencesService } from './licences.service';
import { ScheduledTasksService } from '../common/services/scheduled-tasks.service';
export declare class VerificationModule implements OnModuleInit {
    private licences;
    private verification;
    private tasks;
    constructor(licences: LicencesService, verification: VerificationService, tasks: ScheduledTasksService);
    onModuleInit(): void;
}
