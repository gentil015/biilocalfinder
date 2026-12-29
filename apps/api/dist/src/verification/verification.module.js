"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.VerificationModule = void 0;
const common_1 = require("@nestjs/common");
const notifications_module_1 = require("../notifications/notifications.module");
const files_module_1 = require("../files/files.module");
const trust_safety_module_1 = require("../trust-safety/trust-safety.module");
const verification_service_1 = require("./verification.service");
const licences_service_1 = require("./licences.service");
const contact_verification_service_1 = require("./contact-verification.service");
const verification_controller_1 = require("./verification.controller");
const scheduled_tasks_service_1 = require("../common/services/scheduled-tasks.service");
let VerificationModule = class VerificationModule {
    constructor(licences, verification, tasks) {
        this.licences = licences;
        this.verification = verification;
        this.tasks = tasks;
    }
    onModuleInit() {
        this.tasks.register('permit-sweep', { everyMinutes: 60 }, () => this.licences.sweep());
        this.tasks.register('verification-sweep', { dailyAtUtc: '02:00' }, () => this.verification.sweepExpired());
    }
};
exports.VerificationModule = VerificationModule;
exports.VerificationModule = VerificationModule = __decorate([
    (0, common_1.Module)({
        imports: [
            notifications_module_1.NotificationsModule,
            files_module_1.FilesModule,
            trust_safety_module_1.TrustSafetyModule,
        ],
        controllers: [verification_controller_1.ProviderVerificationController, verification_controller_1.ProviderLicencesController, verification_controller_1.ContactVerificationController, verification_controller_1.AdminVerificationController],
        providers: [
            verification_service_1.VerificationService,
            licences_service_1.LicencesService,
            contact_verification_service_1.ContactVerificationService,
        ],
        exports: [verification_service_1.VerificationService],
    }),
    __metadata("design:paramtypes", [licences_service_1.LicencesService,
        verification_service_1.VerificationService,
        scheduled_tasks_service_1.ScheduledTasksService])
], VerificationModule);
//# sourceMappingURL=verification.module.js.map