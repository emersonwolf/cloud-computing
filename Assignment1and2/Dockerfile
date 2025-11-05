FROM nginx:alpine
# Copy all static assets into Nginx’s web root
COPY . /usr/share/nginx/html/
# (Optional) If you only want specific folders, copy them explicitly:
# COPY index.html /usr/share/nginx/html/index.html
# COPY images/ /usr/share/nginx/html/images/
# COPY css/ /usr/share/nginx/html/css/
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
