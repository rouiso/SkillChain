// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface ITrainingProvider {
    function isAuthorizedProvider(address provider) external view returns (bool);
}

contract SkillBadge {
    struct Skill {
        uint256 id;
        address issuer;
        string name;
        string description;
        string category;
        bool exists;
    }

    struct Badge {
        uint256 id;
        address student;
        address issuer;
        uint256 skillId;
        uint256 issueDate;
        bool isRevoked;
        bool exists;
    }

    ITrainingProvider public immutable trainingProvider;
    uint256 private nextSkillId = 1;
    uint256 private nextBadgeId = 1;
    mapping(uint256 => Skill) private skills;
    mapping(uint256 => Badge) private badges;
    mapping(address => uint256[]) private userBadges;

    event SkillAdded(uint256 indexed skillId, address indexed issuer);
    event BadgeIssued(uint256 indexed badgeId, address indexed student, address indexed issuer);
    event BadgeRevoked(uint256 indexed badgeId, address indexed issuer);

    constructor(address trainingProviderAddress) {
        require(trainingProviderAddress != address(0), "Invalid provider contract");
        trainingProvider = ITrainingProvider(trainingProviderAddress);
    }

    modifier onlyAuthorizedProvider() {
        require(trainingProvider.isAuthorizedProvider(msg.sender), "Not an authorized provider");
        _;
    }

    function addSkill(
        string calldata name,
        string calldata description,
        string calldata category
    ) external onlyAuthorizedProvider returns (uint256) {
        require(bytes(name).length > 0, "Skill name is required");
        require(bytes(description).length > 0, "Skill description is required");
        require(bytes(category).length > 0, "Skill category is required");

        uint256 skillId = nextSkillId++;
        skills[skillId] = Skill(skillId, msg.sender, name, description, category, true);
        emit SkillAdded(skillId, msg.sender);
        return skillId;
    }

    function issueBadge(address student, uint256 skillId)
        external
        onlyAuthorizedProvider
        returns (uint256)
    {
        require(student != address(0), "Invalid student address");
        Skill storage skill = skills[skillId];
        require(skill.exists, "Skill does not exist");
        require(skill.issuer == msg.sender, "Skill belongs to another provider");

        uint256 badgeId = nextBadgeId++;
        badges[badgeId] = Badge(badgeId, student, msg.sender, skillId, block.timestamp, false, true);
        userBadges[student].push(badgeId);
        emit BadgeIssued(badgeId, student, msg.sender);
        return badgeId;
    }

    function revokeBadge(uint256 badgeId) external {
        Badge storage badge = badges[badgeId];
        require(badge.exists, "Badge does not exist");
        require(badge.issuer == msg.sender, "Only the issuing provider can revoke");
        require(!badge.isRevoked, "Badge already revoked");

        badge.isRevoked = true;
        emit BadgeRevoked(badgeId, msg.sender);
    }

    function getSkillDetails(uint256 skillId) external view returns (Skill memory) {
        require(skills[skillId].exists, "Skill does not exist");
        return skills[skillId];
    }

    function getBadgeDetails(uint256 badgeId) external view returns (Badge memory) {
        require(badges[badgeId].exists, "Badge does not exist");
        return badges[badgeId];
    }

    function verifyBadge(uint256 badgeId) external view returns (bool) {
        Badge storage badge = badges[badgeId];
        return
            badge.exists &&
            !badge.isRevoked &&
            trainingProvider.isAuthorizedProvider(badge.issuer);
    }

    function getUserBadges(address student) external view returns (uint256[] memory) {
        return userBadges[student];
    }
}
