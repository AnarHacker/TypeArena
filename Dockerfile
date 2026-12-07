FROM eclipse-temurin:25-jdk-jammy AS build
WORKDIR /app
COPY src/kosenclub/*.java src/kosenclub/
RUN javac --release 25 -encoding UTF-8 -d classes src/kosenclub/*.java

FROM eclipse-temurin:25-jre-jammy
WORKDIR /app
COPY --from=build /app/classes ./classes
COPY web/ ./web/
ENV PORT=10000
EXPOSE 10000
CMD ["java", "-cp", "classes", "kosenclub.ArenaServer", "web"]
