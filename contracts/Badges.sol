// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

contract Badges is ERC721, Ownable {
    uint256 private _nextTokenId = 1;
    
    // Badge types
    uint256 public constant SURVIVOR_BADGE = 1;
    uint256 public constant CHAMPION_BADGE = 2;
    uint256 public constant CHARITABLE_BADGE = 3;
    
    mapping(uint256 => uint256) public badgeTypes;
    mapping(address => mapping(uint256 => bool)) public hasBadgeType;
    
    event BadgeMinted(address indexed to, uint256 indexed tokenId, uint256 badgeType);

    constructor() ERC721("Jenga Badges", "JBADGE") Ownable(msg.sender) {}

    function mintBadge(address to, uint256 badgeType) external onlyOwner {
        require(badgeType >= 1 && badgeType <= 3, "Invalid badge type");
        require(!hasBadgeType[to][badgeType], "Already has this badge type");
        
        uint256 tokenId = _nextTokenId++;
        badgeTypes[tokenId] = badgeType;
        hasBadgeType[to][badgeType] = true;
        
        _mint(to, tokenId);
        emit BadgeMinted(to, tokenId, badgeType);
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        
        uint256 badgeType = badgeTypes[tokenId];
        string memory badgeName;
        
        if (badgeType == SURVIVOR_BADGE) {
            badgeName = "Survivor";
        } else if (badgeType == CHAMPION_BADGE) {
            badgeName = "Champion";
        } else if (badgeType == CHARITABLE_BADGE) {
            badgeName = "Charitable";
        }
        
        return string(abi.encodePacked("data:application/json,{\"name\":\"", badgeName, " Badge\",\"description\":\"Blockchain Jenga Badge\"}"));
    }
}