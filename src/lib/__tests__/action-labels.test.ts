import { describe, it, expect } from "vitest";
import { getActionLabel, getPermissionDisplayLabel, parseTarget } from "../action-labels";

describe("getActionLabel", () => {
  it("returns human-readable label for known actions", () => {
    expect(getActionLabel("remove_member")).toBe("Remove Member");
    expect(getActionLabel("invite_member")).toBe("Invite Member");
    expect(getActionLabel("create_team")).toBe("Create Team");
    expect(getActionLabel("delete_team")).toBe("Delete Team");
    expect(getActionLabel("set_repo_access")).toBe("Set Repo Access");
    expect(getActionLabel("cancel_invitation")).toBe("Cancel Invitation");
  });

  it("returns raw action for unknown actions", () => {
    expect(getActionLabel("unknown_action")).toBe("unknown_action");
  });
});

describe("getPermissionDisplayLabel", () => {
  it("maps API values to display labels", () => {
    expect(getPermissionDisplayLabel("pull")).toBe("Read");
    expect(getPermissionDisplayLabel("push")).toBe("Write");
    expect(getPermissionDisplayLabel("triage")).toBe("Triage");
    expect(getPermissionDisplayLabel("maintain")).toBe("Maintain");
    expect(getPermissionDisplayLabel("admin")).toBe("Admin");
  });

  it("returns raw value for unknown permissions", () => {
    expect(getPermissionDisplayLabel("unknown")).toBe("unknown");
  });
});

describe("parseTarget", () => {
  it("parses member targets", () => {
    const parts = parseTarget("remove_member", "octocat");
    expect(parts).toHaveLength(1);
    expect(parts[0].label).toBe("octocat");
    expect(parts[0].href).toBe("/members/octocat");
  });

  it("parses team targets", () => {
    const parts = parseTarget("delete_team", "devops");
    expect(parts).toHaveLength(1);
    expect(parts[0].href).toBe("/teams/devops");
  });

  it("parses repo targets", () => {
    const parts = parseTarget("update_repo", "my-repo");
    expect(parts).toHaveLength(1);
    expect(parts[0].href).toBe("/repos/my-repo");
  });

  it("parses compound team/member targets", () => {
    const parts = parseTarget("add_to_team", "devops/octocat");
    expect(parts).toHaveLength(3); // team, separator, member
    expect(parts[0].href).toBe("/teams/devops");
    expect(parts[2].href).toBe("/members/octocat");
  });

  it("returns plain label for unknown patterns", () => {
    const parts = parseTarget("unknown", "something");
    expect(parts).toHaveLength(1);
    expect(parts[0].label).toBe("something");
    expect(parts[0].href).toBeUndefined();
  });
});
