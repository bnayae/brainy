# The release build is shrunk: what nobody calls is taken out. What is called only by its name has to be named here.

# The library that brings the parts after the install (asset-delivery) works with WorkManager 2.9.1 and its small Room
# database. Both make these by their name, when the app starts, and their own rules keep the class without the way to
# make one. Since version 9 of the Android build tools that isn't enough, and the app fell before its first picture.
# Newer versions of these libraries bring the same two rules.
-keep class * extends androidx.room.RoomDatabase { void <init>(); }
-keep class * extends androidx.work.InputMerger { void <init>(); }
