# バックエンド（Spring Boot）のイメージ。リポジトリのルートをビルドコンテキストにする
# テストは CI の check ジョブで済んでいるので、ここでは飛ばす
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY backend/ ./
RUN ./mvnw -q -DskipTests package && cp target/hiroba-*.jar /app.jar

FROM eclipse-temurin:21-jre
COPY --from=build /app.jar /app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app.jar"]
