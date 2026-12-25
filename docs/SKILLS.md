# Skills and AI use

## Version 2
BATCH is made by Mostafa Elnagar: the idea, the first version, the requirements and the design choices are his. He built version 2 with Claude (Anthropic) as his coding agent. The method was:

1. Read the feedback and turn it into requirements.
2. Keep the tested math, and move it into the new framework.
3. Design the database, then test its security rules as two different users.
4. Build the interface, then test it in a real browser at desktop and phone sizes.

## Design skill: Superdesign
He used the [Superdesign](https://github.com/superdesigndev/superdesign-skill) skill for the look of BATCH: the cream and navy theme and the type. Version 2 keeps that theme and adds a dark one. The ideas for the dock at the top, the side menu and the sideways scroll on the landing page come from the Superdesign library, rebuilt here in our own code. A copy of the skill is in `skills/superdesign/`, under its MIT license.
