# **Netflix-BIU Platform**

This project delivers a full-stack Netflix-style streaming platform, combining a React-based Web Application, an Android Application developed with Java/XML, and a Node.js + MongoDB backend. It supports dynamic movie browsing, user authentication, admin capabilities, and multi-platform access.

The system operates with the following features:

### Key Features
1. **Multi-Platform Architecture:** A fully functional React web app and Android native app communicate with a central server.
2. **MongoDB Database**: Efficient, scalable storage for movies, users, and categories.
3. **User Experience**: Users can register, log in, browse movies, view details, and stream content.
4. **Admin Management**:  Admins can dynamically manage categories and movies.
5. **Authentication and Authorization**: JWT-based secure authentication with role-based access control.
6. **Dark/Light Mode**: Theme toggle supported across platforms.
7. **MVVM Android Structure**: Android app follows the MVVM architecture with Room DB and LiveData.



## Quick Start

With Docker installed, run everything with one command (or double-click **Start Netflix-BIU.command** on macOS):

```bash
./start.sh           # build, start, load the catalog on first run, open http://localhost:3000
./start.sh --reset   # same, but reload the catalog from scratch
./start.sh --stop    # stop everything
```

Sign in as `user0@example.com` / `password123`, or as admin with `admin@example.com` / `admin123`.

##  Wiki Documentation

Refer to the following pages for setup, usage, and UI demos:

-  [Installation Guide]([https://github.com/idorozin/Netflix-BIU/blob/ex4/wiki/installation.md](https://github.com/idorozin/Netflix-BIU/blob/main/wiki/installation.md))
-  [Android App Example]([https://github.com/idorozin/Netflix-BIU/blob/ex4/wiki/android_example.md](https://github.com/idorozin/Netflix-BIU/blob/main/wiki/web_example.md))
-  [Web App Example]([https://github.com/idorozin/Netflix-BIU/blob/ex4/wiki/web_example.md](https://github.com/idorozin/Netflix-BIU/blob/main/wiki/android_example.md))



### Final Notes
This project demonstrates a full-stack media platform integrating mobile and web technologies with real-world user flows and secure backend communication. It was built as part of the Advanced Programming Systems course (Assignment 4) and reflects production-grade architecture using modern tools and best practices.
