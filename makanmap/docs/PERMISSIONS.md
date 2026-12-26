# Permissions

Every write runs through `runAction` in `src/server/services/actions.ts`, which checks the role again at the moment of writing.

| Action | Visitor | Signed in | Agent | Moderator, admin |
|---|---|---|---|---|
| Search, details, compare, calculate, 3D, help | Yes | Yes | Yes | Yes |
| Save, saved search, profile, ticket, review | No | Own records | Own records | Own records |
| Inquiry, callback, visit request | No | Yes | Yes | Yes |
| Cancel a request | No | Own | Own | Own |
| Confirm or decline a request | No | No | Own listings | No |
| Approve or reject a pending listing | No | No | No | Yes |

The assistant can only prepare an action. It is stored with the user, target, details and a 15-minute expiry, and runs once when that same user confirms. There is no tool that lets the model confirm.
