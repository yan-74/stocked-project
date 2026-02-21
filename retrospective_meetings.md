# Team Meetings:

## PoC Retrospective Meeting (Feb 6)

What is your stack?

- We are using Express and Node.js for the backend, React for the frontend, and Postgresql through Supabase for the database.

How are you using blob storage?

- We are using the free blob storage on Supabase to store the users' profile pictures, but it's only 50MB and we may have to switch to Azure Blob Storage in the future.

Have you deployed yet?

- Antoine is currently attempting to deploy on Azure, but it's a little bit tricky. Yan Chi is going to also deploy on Render for dev so that we can test things out. 

Who is the scrum master and who is the product manager?

- We didn't exactly define roles for specific people, since the proof of concept was quite simple, we all did part of each roles' responsibilities. Riad was most like the product manager, he checked every merge request and helped ensure that all the features had been implemented. Antoine acted most like the scrum master, reminding everyone of their tasks and keeping track of deadlines.

How is communication/teamwork going?

- Communication is frequent and going well, the team morale is good, we haven't had any disagreements yet.

How did you separate tasks?

- We separated tasks at the very beginning based on what we each wanted to do. Antoine really wanted to do the charts, while Artem wanted to do authentication.

How did you ensure that your features didn't cross over?

- It's still the proof of concept, so most of our features are quite separate from each other. The authentication and charts wouldn't conflict, for example. Yan Chi and Riad worked on the course modules, creating feature branches and using git rebase before implementing their features to avoid conflicts.

What went well?

- We figured out most of the new technology we had to implement right away, and a lot of the features we are implementing in this proof of concept can be directly used in the actual project.

What could have gone better?

- (Riad) Our GitLab Issues were a little bit confusing, some of them weren't labeled properly and it felt quite overwhelming at times to have big issues for entire features. 

Any questions?

- We are a little concerned that our project might be too simple, since we basically have the core of our app working in the proof of concept already.

- Jaya: For some teams the proof of concept is really simple, that's a normal thing. You can decide for yourself if you want to change your tech stack, but when it comes to the actual project you can always add more features. You might not hit problems until you start implementing other features. 

---

## PoC Retrospective Meeting (Feb 20)

What went well this sprint:

- **Artem**: Good awareness about what everyone else did.
- **Antoine**: General progress; we did a lot for Sprint 1 that puts us ahead.
- **Riad**: Team coordination; we helped each other a lot when issues came up, and communication was strong.
- **Yan Chi**: We planned for the future (for example, modular courses) so adding more in the next sprint is easier.

What can we improve on:

- **Artem**: Each MR has too many commits, which makes review difficult; we should break MRs into smaller pieces.
- **Antoine**: We should use health status for tasks.
- **Riad**: Improve issue timeliness by working consistently over time rather than rushing features near deadlines.
- **Yan Chi**: Collaborate more as a team to resolve shared issues (for example, local dev environment and Supabase issues).