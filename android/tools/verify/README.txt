verify/V.java + android/util/ResourceTypes.java
  Port of the AOSP binary XML reader (ResourceTypes.cpp, node walker only) used to check that
  AndroidManifest.xml and res/xml/*.xml inside the built APK can be parsed with the same rules
  the platform applies ("Corrupt XML binary file" comes from this reader).

  javac -d out android/util/ResourceTypes.java V.java
  java -cp out V ../out/CeSur.apk
