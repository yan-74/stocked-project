# Stocked-POC

**Team: Artem Brandt, Antoine Labbe, Riad Maaji, and Yan Chi Ng**

## Project Summary

Stocked is a real-time practice trading platform that provides backtrading courses using old stock data and real-time data. The real uniqueness to this platform is the free courses provided by Stocked Incorporated backed by real historical information allowing users to deepen their understanding of the stock market and how it fluctuates.

## Project Setup:

First, clone this git repository using HTTPS/SSH

Once cloned, cd into the /client directory.
Run ```npm install```, then create a .env file following the .env.example

### Supabase Setup

- Create a Supabase account if you don't have one and login
- Create an Organization, then Create a new project for your own Postgres database
- Click the connect button at the top -> API Keys 
- Copy the Project URL and Anon Key and put it in your .env file in /client.

Then, cd into the /client directory, run ```npm install``` again, and create a .env file following the .env.example

### Finnhub Setup

- Create a Finnhub account on finnhub.io if you don't have one and login
- Copy your free API KEY and put it in your .env file in /server

### To run the app in development:

- Run ```node app.mjs``` in /server directory to start the server
- Run ```npm run dev``` in /client directory to start the app.

The app will be listening on ```http://localhost:5173```
