
import { Router } from "express";
import {
  createGroupController,
  getUserGroupsController,
} from "../controllers/group.controller.js";
import { createInvitationController } from "../controllers/invitation.controller.js";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireGroupRole } from "../middleware/group.middleware.js";
import { acceptInvitationController } from "../controllers/invitation.controller.js";
import { getGroupMembersController } from "../controllers/group.controller.js";
import { updateMemberRoleController } from "../controllers/group.controller.js";
import { removeGroupMemberController } from "../controllers/group.controller.js";
import { getGroupInvitationsController } from "../controllers/invitation.controller.js";
import { revokeInvitationController } from "../controllers/invitation.controller.js";
import { getMyInvitationsController } from "../controllers/invitation.controller.js";
import { acceptMyInvitationController } from "../controllers/invitation.controller.js";
import { declineMyInvitationController } from "../controllers/invitation.controller.js";

const router = Router();

router.use(authenticate);

router.post("/", createGroupController);
router.get("/", getUserGroupsController);

router.post(
  "/:groupId/invitations",
  requireGroupRole("owner"),
  createInvitationController
);

router.post(
  "/invitations/accept",
  acceptInvitationController
);

router.get(
  "/:groupId/members",
  requireGroupRole("owner", "member", "viewer"),
  getGroupMembersController
);

router.patch(
  "/:groupId/members/:memberId/role",
  requireGroupRole("owner"),
  updateMemberRoleController
);

router.delete(
  "/:groupId/members/:memberId",
  requireGroupRole("owner"),
  removeGroupMemberController
);

router.get(
  "/:groupId/invitations",
  requireGroupRole("owner"),
  getGroupInvitationsController
);

router.get("/invitations/mine", getMyInvitationsController);

router.post(
  "/invitations/:invitationId/accept",
  acceptMyInvitationController
);

router.post(
  "/invitations/:invitationId/decline",
  declineMyInvitationController
);

router.delete(
  "/:groupId/invitations/:invitationId",
  requireGroupRole("owner"),
  revokeInvitationController
);

export default router;
