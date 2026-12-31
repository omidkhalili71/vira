# Task: Fix Direct Conversation Deletion and Reopening Behavior

You are working on an existing Messenger application built with a monorepo architecture.

## Phase 1 — Understand the Existing Project (Do Not Modify Anything Yet)

Before making any changes, thoroughly inspect the project to understand its architecture and implementation.

Explore and identify:

1. Monorepo structure, workspaces, and package responsibilities.
2. Frontend architecture, routing, state management, React Query configuration, and API clients.
3. Backend architecture, controllers, services, routes, authentication, and Socket.IO setup.
4. Prisma schema, database models, relations, indexes, and existing migrations.
5. Direct conversation creation and retrieval logic.
6. Message sending, receiving, pagination, and real-time delivery.
7. Conversation membership management and visibility logic.
8. Socket.IO rooms, user-specific rooms, conversation rooms, and real-time events.
9. React Query cache invalidation and conversation/message state synchronization.

Pay particular attention to these existing fields and concepts:

- `Conversation.directKey`
- `ConversationMember.hiddenAt`
- `ConversationMember.clearedAt`
- `ConversationMember.lastReadAt`

Also inspect the existing implementation of:

- `hideDirectConversation`
- `createDirectConversation`
- `getMessages`
- `getUserConversations`
- Message sending and Socket.IO event handlers.

**Important:** Do not assume the architecture or invent new abstractions. Read the actual source code and understand how the existing implementation works.

At the end of this phase, provide a concise summary of the architecture and explain the current conversation lifecycle.

Do not modify any files during Phase 1.

## Phase 2 — Analyze the Bug

After understanding the project, investigate the following behavior.

### Current problem

When User A deletes a direct conversation:

- User A's conversation is hidden.
- User B still has the conversation.
- However, when User B sends a new message, User A does not receive or see it.
- When User A starts chatting with User B again, old messages become visible in some cases.

### Expected behavior

Conversation history and visibility must be independent for each participant.

Example:

1. User A and User B have an existing direct conversation with several messages.
2. User A deletes the conversation.
3. The conversation disappears only from User A's conversation list.
4. User B keeps the existing conversation and all its messages.
5. User B sends a new message.
6. User A must receive the new message in real time and see the conversation again.
7. For User A, this must behave like a new conversation: messages created before deletion must remain invisible.
8. For User B, the new message must appear in the existing conversation, preserving the entire previous history.
9. If User A replies, User B sees the reply in the existing conversation.
10. User A must never see messages created before their deletion timestamp.

This behavior must continue working across page refreshes, reconnects, pagination, and repeated conversation reopening.

## Phase 3 — Implement the Fix

Implement the necessary changes using the existing architecture.

Requirements:

### 1. Independent message visibility

Use `ConversationMember.clearedAt` to determine which messages each participant can see.

A participant must only receive messages satisfying their own visibility boundary.

Do not modify or reset the other participant's `clearedAt`.

### 2. Hidden conversation reactivation

When a participant receives a new message after hiding a direct conversation:

- Reactivate that participant's conversation membership by setting `hiddenAt` to `null`.
- Preserve their existing `clearedAt`.
- Make the conversation visible in their conversation list.
- Ensure the sender's conversation remains unchanged.

### 3. Real-time message delivery

Inspect Socket.IO room membership and event handling.

Ensure that a participant who previously hid a conversation can receive new messages.

Do not rely exclusively on the existing conversation room if hidden members are removed from it.

Use the existing user-specific room architecture where appropriate.

Ensure that real-time payloads respect the recipient's message visibility boundary.

### 4. Direct conversation creation

When User A starts another conversation with User B:

- Reuse the existing direct conversation identified by `directKey`.
- Do not create duplicate direct conversations.
- Do not reset `clearedAt`.
- Reactivate only User A's membership.
- Return only messages visible to User A.

### 5. Message retrieval and pagination

Ensure that all message retrieval endpoints respect `clearedAt`.

Check cursor validation and pagination so that old messages cannot become visible through pagination or cursor manipulation.

### 6. Frontend and React Query

Inspect the frontend for stale message caches.

Ensure that:

- Old cached messages are removed or invalidated when a conversation is cleared.
- New incoming messages update the correct conversation.
- Conversation lists are refreshed or updated when a hidden conversation becomes active again.
- Reopening a conversation does not restore old messages from React Query cache.
- The behavior remains correct after page refresh and socket reconnection.

## Phase 4 — Testing

Test these scenarios:

1. A deletes a conversation; B still sees all messages.
2. B sends a message; A receives it in real time.
3. A sees only the new message, not the old history.
4. A replies; B sees the reply alongside the old history.
5. A refreshes the page; old messages remain hidden.
6. A opens the conversation again; old messages do not reappear.
7. Message pagination cannot retrieve messages older than A's `clearedAt`.
8. Both users can continue chatting normally.
9. No duplicate direct conversations are created.
10. Existing group conversation behavior is not affected.

## Important Engineering Constraints

- Preserve the existing project architecture and coding conventions.
- Do not rewrite unrelated modules.
- Do not introduce unnecessary dependencies.
- Do not delete existing messages from the database.
- Do not change the other participant's conversation history or visibility.
- Do not break read receipts, unread counts, typing indicators, presence, replies, or message pagination.
- Handle concurrent message delivery and conversation reactivation safely.
- Use Prisma transactions where necessary.
- Add or update tests if the project has an existing test setup.
- Do not create a migration unless a schema change is genuinely necessary.

## Final Report

After implementation, provide:

1. Root cause of the bug.
2. Files modified.
3. Explanation of each important change.
4. Database migration details, if any.
5. Tests performed and their results.
6. Any remaining issues or limitations.

Do not claim that a scenario is fixed unless you have actually verified it.

Work incrementally and prioritize correctness over making broad changes.